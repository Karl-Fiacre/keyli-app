// Envoi d'un SMS par l'API Orange Developer « SMS Côte d'Ivoire » (2.0).
// Aucune dépendance à Deno : testé par src/test/orangeSms.test.ts.
// Documentation : https://developer.orange.com/apis/sms/getting-started

const URL_JETON = 'https://api.orange.com/oauth/v3/token'
// Adresse d'envoi imposée par Orange pour la Côte d'Ivoire
const ADRESSE_CI = 'tel:+2250000'
const URL_ENVOI = `https://api.orange.com/smsmessaging/v1/outbound/${encodeURIComponent(ADRESSE_CI)}/requests`
// Supabase abandonne l'appel au bout de 5 s : on répond avant
const DELAI_MS = 4500

export interface ConfigOrange {
  clientId: string
  clientSecret: string
  expediteur: string
}

// Numéro reçu de Supabase (avec ou sans « + ») → +225…, null si ce n'est pas
// un mobile ivoirien
export function mobileIvoirien(numero: unknown): string | null {
  const chiffres = String(numero ?? '').replace(/^\+/, '')
  return /^225(01|05|07)\d{8}$/.test(chiffres) ? `+${chiffres}` : null
}

// Sans accent ni caractère spécial : un seul SMS facturé (160 caractères)
export function texteCode(code: string): string {
  return `Keyli : votre code est ${code}. Ne le communiquez a personne.`
}

// Jeton valable 1 h, réutilisé entre deux appels (demande d'Orange)
let jeton: { valeur: string; expire: number } | null = null

export function oublierJeton() {
  jeton = null
}

async function obtenirJeton(c: ConfigOrange, signal: AbortSignal, appel: typeof fetch): Promise<string> {
  if (jeton && jeton.expire > Date.now()) return jeton.valeur
  const reponse = await appel(URL_JETON, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Basic ${btoa(`${c.clientId}:${c.clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
  })
  const corps = await reponse.json().catch(() => ({}))
  if (!reponse.ok || !corps.access_token) throw new Error(`Jeton Orange refusé (${reponse.status})`)
  // 5 minutes de marge avant l'expiration annoncée
  jeton = { valeur: corps.access_token, expire: Date.now() + (Number(corps.expires_in ?? 3600) - 300) * 1000 }
  return jeton.valeur
}

export async function envoyerSms(
  c: ConfigOrange,
  destinataire: string,
  message: string,
  appel: typeof fetch = fetch,
): Promise<void> {
  const signal = AbortSignal.timeout(DELAI_MS)
  const envoyer = async () =>
    appel(URL_ENVOI, {
      method: 'POST',
      signal,
      headers: {
        Authorization: `Bearer ${await obtenirJeton(c, signal, appel)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        outboundSMSMessageRequest: {
          address: `tel:${destinataire}`,
          senderAddress: ADRESSE_CI,
          senderName: c.expediteur,
          outboundSMSTextMessage: { message },
        },
      }),
    })

  let reponse = await envoyer()
  if (reponse.status === 401) {
    // Jeton expiré avant l'heure : un seul nouvel essai
    oublierJeton()
    reponse = await envoyer()
  }
  if (!reponse.ok) {
    // Le détail d'Orange (solde épuisé, nom d'expéditeur refusé…) va dans les
    // journaux, numéros masqués
    const detail = (await reponse.text().catch(() => '')).replace(/\d{6,}/g, '…').slice(0, 300)
    throw new Error(`Orange a refusé le SMS (${reponse.status}) ${detail}`)
  }
}
