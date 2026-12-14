// envoyer-pushs — vide la file des notifications push
// (pushs_sortants_keyli, docs/MODULES/mobile.md, Sprint 17). Réveillée
// chaque minute par la tâche keyli-envoi-pushs (pg_cron + pg_net) quand des
// push sont dus. Un appel extérieur ne peut qu'avancer un envoi déjà prévu :
// la file, le texte et les jetons viennent de la base.
//
// Envoi DIRECT (choix du porteur du 2026-11-11) :
// * iPhone : Apple APNs, jeton signé ES256 avec la clé .p8 — secrets
//   APNS_KEY_ID, APNS_TEAM_ID, APNS_CLE_PRIVEE (contenu du .p8),
//   APNS_BUNDLE_ID (défaut com.keyli.app) ;
// * Android : Google FCM HTTP v1, jeton OAuth signé RS256 avec le compte de
//   service Firebase — secret FCM_COMPTE_SERVICE (JSON complet, ou encodé
//   en base64).
// Secrets posés par le porteur ; une plateforme non configurée est
// signalée comme échec (nouvel essai), sans bloquer l'autre.
import { clientServeur, json } from '../_shared/commun.ts'
import { envoyerApns, envoyerFcm, type Appareil, type Contenu } from '../_shared/push.ts'

interface PushDu {
  id: string
  categorie: 'notification' | 'message'
  type: string | null
  titre: string | null
  contenu: string | null
  property_id: string | null
  expediteur_id: string | null
  expediteur: string | null
  extrait: string | null
  non_lus: number | null
  appareils: Appareil[]
}

const LOT = 50

// « de Koffi » / « d’Aminata »
function de(nom: string): string {
  return /^[aeiouyhàâäéèêëîïôöùûü]/i.test(nom) ? `d’${nom}` : `de ${nom}`
}

function composer(p: PushDu): Contenu {
  if (p.categorie === 'message') {
    const qui = p.expediteur ?? 'Un utilisateur'
    const n = p.non_lus ?? 1
    return {
      titre: n > 1 ? `${n} nouveaux messages ${de(qui)}` : `Nouveau message ${de(qui)}`,
      texte: p.extrait ?? `${qui} vous a écrit sur Keyli.`,
      donnees: {
        categorie: 'message',
        property_id: p.property_id ?? '',
        expediteur_id: p.expediteur_id ?? '',
      },
    }
  }
  return {
    titre: p.titre ?? 'Keyli',
    texte: p.contenu ?? 'Nouvelle notification',
    donnees: { categorie: 'notification', type: p.type ?? '', property_id: p.property_id ?? '' },
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erreur: 'Méthode non autorisée' }, 405)

  const serveur = clientServeur()
  const { data, error } = await serveur.rpc('prendre_pushs_keyli', { p_limite: LOT })
  if (error) {
    // Détail dans les journaux seulement, jamais dans la réponse
    console.error('prendre_pushs_keyli :', error.message)
    return json({ erreur: 'Traitement momentanément impossible' }, 500)
  }

  const lot = (data ?? []) as PushDu[]
  const invalides: string[] = []
  let envoyes = 0
  for (const p of lot) {
    const c = composer(p)
    let atteint = false
    let erreur = ''
    // Tous les téléphones du compte reçoivent la notification
    for (const a of p.appareils ?? []) {
      try {
        const r = a.plateforme === 'ios' ? await envoyerApns(a, c) : await envoyerFcm(a, c)
        if (r === true) atteint = true
        else if (r === 'invalide') invalides.push(a.jeton)
        else erreur = `Refus ${a.plateforme}`
      } catch (err) {
        // Secret absent ou mal formé : message sans valeur sensible
        erreur = (err as Error).message
      }
    }
    // Tous les jetons refusés : rien à retenter
    const seulementInvalides = !atteint && !erreur
    await serveur.rpc('terminer_push_keyli', {
      p_id: p.id,
      p_ok: atteint || seulementInvalides,
      p_erreur: atteint || seulementInvalides ? null : erreur,
    })
    if (atteint) envoyes++
  }
  if (invalides.length) await serveur.rpc('retirer_jetons_push_keyli', { p_jetons: invalides })
  return json({ pris: lot.length, envoyes, jetons_retires: invalides.length })
})
