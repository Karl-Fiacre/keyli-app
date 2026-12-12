// Envoi des codes par Orange (supabase/functions/envoyer-sms-auth/orange.ts)
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  envoyerSms,
  mobileIvoirien,
  oublierJeton,
  texteCode,
} from '../../supabase/functions/envoyer-sms-auth/orange'

const config = { clientId: 'id', clientSecret: 'secret', expediteur: 'Keyli' }
const reponse = (statut: number, corps: unknown = {}) => new Response(JSON.stringify(corps), { status: statut })
const jeton = () => reponse(200, { access_token: 'J', expires_in: '3600' })

describe('SMS Orange', () => {
  beforeEach(() => oublierJeton())

  it('n’accepte que les mobiles ivoiriens', () => {
    expect(mobileIvoirien('2250701020304')).toBe('+2250701020304')
    expect(mobileIvoirien('+2250501020304')).toBe('+2250501020304')
    expect(mobileIvoirien('33612345678')).toBeNull()
    expect(mobileIvoirien('2252722334455')).toBeNull()
    expect(mobileIvoirien(undefined)).toBeNull()
  })

  it('tient en un seul SMS sans caractère spécial', () => {
    expect(texteCode('123456')).toMatch(/^[\x20-\x7e]{1,160}$/)
  })

  it('envoie avec le nom Keyli et réutilise le jeton', async () => {
    const appel = vi.fn<typeof fetch>(async (url) => (String(url).includes('oauth') ? jeton() : reponse(201)))
    await envoyerSms(config, '+2250701020304', 'Bonjour', appel)
    await envoyerSms(config, '+2250701020304', 'Bonjour', appel)
    expect(appel).toHaveBeenCalledTimes(3)
    const [url, init] = appel.mock.calls[1]
    expect(url).toBe('https://api.orange.com/smsmessaging/v1/outbound/tel%3A%2B2250000/requests')
    expect(JSON.parse(String(init?.body)).outboundSMSMessageRequest).toEqual({
      address: 'tel:+2250701020304',
      senderAddress: 'tel:+2250000',
      senderName: 'Keyli',
      outboundSMSTextMessage: { message: 'Bonjour' },
    })
  })

  it('renouvelle une fois le jeton expiré', async () => {
    const envois = [reponse(401), reponse(201)]
    const appel = vi.fn<typeof fetch>(async (url) => (String(url).includes('oauth') ? jeton() : envois.shift()!))
    await envoyerSms(config, '+2250701020304', 'Bonjour', appel)
    expect(appel).toHaveBeenCalledTimes(4)
  })

  it('signale un refus sans révéler le numéro', async () => {
    const appel = vi.fn<typeof fetch>(async (url) =>
      String(url).includes('oauth') ? jeton() : reponse(400, { texte: 'tel:+2250701020304 refusé' }),
    )
    const echec = envoyerSms(config, '+2250701020304', 'Bonjour', appel)
    await expect(echec).rejects.toThrow('(400)')
    await expect(echec).rejects.not.toThrow('0701020304')
  })
})
