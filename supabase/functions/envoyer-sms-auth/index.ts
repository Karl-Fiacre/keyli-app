// envoyer-sms-auth — « Send SMS Hook » de Supabase Auth : envoie par Orange
// les codes d'inscription et de mot de passe oublié (docs/MODULES/auth.md).
//
// Appelée par Supabase Auth uniquement, sans jeton (verify_jwt = false) : sa
// sécurité repose sur la signature Standard Webhooks (SEND_SMS_HOOK_SECRET).
// Le code n'est jamais journalisé.
//
// Secrets : SEND_SMS_HOOK_SECRET, ORANGE_CLIENT_ID, ORANGE_CLIENT_SECRET,
// ORANGE_SENDER_NAME (facultatif, « Keyli » par défaut).
import { Webhook } from 'npm:standardwebhooks@1.0.0'
import { variable } from '../_shared/commun.ts'
import { envoyerSms, mobileIvoirien, texteCode } from './orange.ts'

// Format d'erreur attendu par Supabase Auth
function erreur(statut: number, message: string): Response {
  return new Response(JSON.stringify({ error: { http_code: statut, message } }), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return erreur(405, 'Méthode non autorisée')

  let evenement: { user?: { phone?: string }; sms?: { otp?: string; phone?: string } }
  try {
    const secret = variable('SEND_SMS_HOOK_SECRET').replace(/^v1,whsec_/, '')
    const corps = await req.text()
    evenement = new Webhook(secret).verify(corps, Object.fromEntries(req.headers)) as typeof evenement
  } catch (e) {
    console.error('Appel refusé :', (e as Error).message)
    return erreur(401, 'Signature invalide')
  }

  // Dernière barrière contre les envois coûteux à l'étranger
  const numero = mobileIvoirien(evenement.sms?.phone || evenement.user?.phone)
  const code = evenement.sms?.otp
  if (!numero) return erreur(422, 'Seuls les numéros mobiles de Côte d’Ivoire sont acceptés')
  if (!code) return erreur(400, 'Code absent')

  try {
    await envoyerSms(
      {
        clientId: variable('ORANGE_CLIENT_ID'),
        clientSecret: variable('ORANGE_CLIENT_SECRET'),
        expediteur: Deno.env.get('ORANGE_SENDER_NAME')?.trim() || 'Keyli',
      },
      numero,
      texteCode(code),
    )
  } catch (e) {
    console.error('Envoi du SMS impossible :', (e as Error).message)
    return erreur(502, 'SMS non envoyé, réessayez dans un instant')
  }
  return new Response('{}', { headers: { 'Content-Type': 'application/json' } })
})
