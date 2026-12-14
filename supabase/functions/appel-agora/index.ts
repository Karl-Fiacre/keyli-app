// appel-agora — appels audio dans Keyli (docs/MODULES/appels.md).
// JWT exigé (verify_jwt) ; l'identité vient du jeton, jamais du corps.
//
// Actions :
//   - « lancer » { interlocuteur, propertyId } : crée l'appel par
//     lancer_appel_keyli (règles en base : conversation existante, pas de
//     blocage…), fait sonner les téléphones de l'appelé (push immédiat, sans
//     attendre la file de chaque minute), rend le jeton Agora de l'appelant ;
//   - « jeton » { appel } : jeton Agora d'un participant, relu avec SES
//     droits (RLS) — l'appelé l'obtient après avoir décroché.
//
// Secrets : AGORA_APP_ID, AGORA_APP_CERTIFICATE (le certificat ne quitte
// jamais le serveur ; l'App ID est public et renvoyé avec le jeton).
import { RtcRole, RtcTokenBuilder } from 'npm:agora-token@2.0.7'
import { clientServeur, clientUtilisateur, enTetesCors, json, statutErreurSql, variable } from '../_shared/commun.ts'
import { envoyerApns, envoyerFcm, type Appareil } from '../_shared/push.ts'

// Un appel dure au plus 2 h (expirer_appels_keyli) : le jeton aussi
const DUREE_JETON_S = 2 * 60 * 60
// Durée de sonnerie (lancer_appel_keyli)
const SONNERIE_S = 45

interface Appel {
  id: string
  appelant_id: string
  appele_id: string
  property_id: string | null
  canal: string
  statut: string
}

const UUID = /^[0-9a-f-]{36}$/i

// Uid Agora fixe par rôle : 1 appelant, 2 appelé (deux participants seulement)
function acces(appel: Appel, moi: string) {
  const uid = moi === appel.appelant_id ? 1 : 2
  const appId = variable('AGORA_APP_ID')
  const jeton = RtcTokenBuilder.buildTokenWithUid(
    appId,
    variable('AGORA_APP_CERTIFICATE'),
    appel.canal,
    uid,
    RtcRole.PUBLISHER,
    DUREE_JETON_S,
    DUREE_JETON_S,
  )
  return { appel, appId, canal: appel.canal, uid, jeton }
}

// Nom affiché sur l'écran d'appel : agence, sinon prénom et nom
async function nomDe(userId: string): Promise<string> {
  const { data } = await clientServeur()
    .from('profiles_keyli')
    .select('first_name, last_name, nom_agence, role_keyli')
    .eq('user_id', userId)
    .maybeSingle()
  if (!data) return 'Un utilisateur Keyli'
  if (data.role_keyli === 'agency' && data.nom_agence) return data.nom_agence
  return [data.first_name, data.last_name].filter(Boolean).join(' ') || 'Un utilisateur Keyli'
}

// Fait sonner tous les téléphones de l'appelé. Un échec n'empêche pas
// l'appel : l'appelé, s'il a Keyli ouvert, le voit arriver en temps réel.
async function sonner(appel: Appel): Promise<void> {
  const serveur = clientServeur()
  const { data: appareils } = await serveur
    .from('appareils_push_keyli')
    .select('jeton, plateforme, environnement')
    .eq('user_id', appel.appele_id)
  if (!appareils?.length) return
  const nom = await nomDe(appel.appelant_id)
  const contenu = {
    titre: 'Appel Keyli',
    texte: `${nom} vous appelle. Touchez pour répondre.`,
    donnees: {
      categorie: 'appel',
      appel_id: appel.id,
      appelant: nom,
      property_id: appel.property_id ?? '',
    },
    canalAndroid: 'appels',
    dureeVie: SONNERIE_S,
    regroupement: appel.id,
  }
  const invalides: string[] = []
  await Promise.all(
    (appareils as Appareil[]).map(async (a) => {
      try {
        const r = a.plateforme === 'ios' ? await envoyerApns(a, contenu) : await envoyerFcm(a, contenu)
        if (r === 'invalide') invalides.push(a.jeton)
      } catch (e) {
        console.error('Sonnerie impossible :', (e as Error).message)
      }
    }),
  )
  if (invalides.length) await serveur.rpc('retirer_jetons_push_keyli', { p_jetons: invalides })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: enTetesCors })
  if (req.method !== 'POST') return json({ erreur: 'Méthode non autorisée' }, 405)

  const autorisation = req.headers.get('Authorization')
  if (!autorisation) return json({ erreur: 'Connexion requise' }, 401)

  let corps: { action?: string; interlocuteur?: string; propertyId?: string | null; appel?: string } = {}
  try {
    corps = await req.json()
  } catch {
    return json({ erreur: 'Requête invalide' }, 400)
  }

  const utilisateur = clientUtilisateur(autorisation)
  const { data: session, error: erreurJeton } = await utilisateur.auth.getUser()
  if (erreurJeton || !session?.user) return json({ erreur: 'Session expirée, reconnectez-vous' }, 401)
  const moi = session.user.id

  try {
    if (corps.action === 'lancer') {
      const propertyId = corps.propertyId ?? null
      if (!UUID.test(corps.interlocuteur ?? '') || (propertyId !== null && !UUID.test(propertyId))) {
        return json({ erreur: 'Requête invalide' }, 400)
      }
      const { data, error } = await utilisateur.rpc('lancer_appel_keyli', {
        p_interlocuteur: corps.interlocuteur,
        p_property: propertyId,
      })
      if (error) return json({ erreur: error.message }, statutErreurSql(error.code))
      const appel = data as Appel
      await sonner(appel)
      return json(acces(appel, moi))
    }

    if (corps.action === 'jeton') {
      if (!UUID.test(corps.appel ?? '')) return json({ erreur: 'Requête invalide' }, 400)
      // Relu avec les droits de l'utilisateur : un tiers ne le voit pas
      const { data: appel } = await utilisateur
        .from('appels_keyli')
        .select('id, appelant_id, appele_id, property_id, canal, statut')
        .eq('id', corps.appel)
        .maybeSingle()
      if (!appel) return json({ erreur: 'Appel introuvable' }, 404)
      const ouvert = appel.statut === 'en_cours' || (appel.statut === 'sonne' && appel.appelant_id === moi)
      if (!ouvert) return json({ erreur: 'Cet appel n’est pas ou plus disponible' }, 409)
      return json(acces(appel as Appel, moi))
    }

    return json({ erreur: 'Action inconnue' }, 400)
  } catch (e) {
    // Secret Agora absent : détail dans les journaux seulement
    console.error('appel-agora :', (e as Error).message)
    return json({ erreur: 'Appels momentanément indisponibles' }, 500)
  }
})
