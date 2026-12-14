// Son des appels sur le web (docs/MODULES/appels.md) : SDK Agora pour le
// navigateur, chargé seulement au premier appel (il ne pèse pas sur les
// autres pages). La base et la fonction appel-agora décident de tout le
// reste ; ici on se contente de brancher le micro et le haut-parleur.
import type { AccesAppel } from '@/partage/lib/appels'

export interface SessionAudio {
  couperMicro: (coupe: boolean) => Promise<void>
  quitter: () => Promise<void>
}

interface Rappels {
  // L'interlocuteur est en ligne et on l'entend
  onAutreConnecte: () => void
  // Il a quitté (raccroché, réseau coupé, onglet fermé)
  onAutreParti: () => void
}

export async function rejoindreAppel(acces: AccesAppel, rappels: Rappels): Promise<SessionAudio> {
  const { default: AgoraRTC } = await import('agora-rtc-sdk-ng')
  // Avertissements et erreurs seulement ; aucun journal envoyé à Agora
  AgoraRTC.setLogLevel(3)
  AgoraRTC.disableLogUpload()

  const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' })
  client.on('user-published', async (utilisateur, type) => {
    if (type !== 'audio') return
    await client.subscribe(utilisateur, 'audio')
    utilisateur.audioTrack?.play()
    rappels.onAutreConnecte()
  })
  client.on('user-left', () => rappels.onAutreParti())

  try {
    await client.join(acces.appId, acces.canal, acces.jeton, acces.uid)
  } catch (e) {
    // Détail technique gardé pour le débogage, message clair pour la personne
    console.error('Agora : connexion impossible', e)
    throw new Error('Connexion à l’appel impossible. Vérifiez votre réseau et réessayez.')
  }
  let micro: Awaited<ReturnType<typeof AgoraRTC.createMicrophoneAudioTrack>>
  try {
    // Annulation d'écho et de bruit : appels souvent passés dans la rue
    micro = await AgoraRTC.createMicrophoneAudioTrack({ AEC: true, ANS: true, AGC: true })
  } catch {
    await client.leave()
    throw new Error('Autorisez l’accès au micro dans votre navigateur pour appeler.')
  }
  await client.publish([micro])

  return {
    couperMicro: (coupe) => micro.setEnabled(!coupe),
    quitter: async () => {
      micro.close()
      await client.leave()
    },
  }
}
