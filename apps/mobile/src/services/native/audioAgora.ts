// Son des appels dans l'application (docs/MODULES/appels.md) : moteur
// Agora natif (react-native-agora). Il n'existe pas dans Expo Go : le module
// n'est chargé qu'au moment d'un appel, et son absence donne un message
// clair au lieu d'un plantage. La base et la fonction appel-agora décident
// de tout le reste ; ici on branche seulement le micro et le haut-parleur.
import { PermissionsAndroid, Platform } from 'react-native'
import { isRunningInExpoGo } from 'expo'
import type { IRtcEngine, IRtcEngineEventHandler } from 'react-native-agora'
import type { AccesAppel } from '@/partage/lib/appels'

export interface SessionAudio {
  couperMicro: (coupe: boolean) => void
  hautParleur: (actif: boolean) => void
  quitter: () => void
}

interface Rappels {
  // L'interlocuteur est en ligne et on l'entend
  onAutreConnecte: () => void
  // Il a quitté (raccroché, réseau coupé, application fermée)
  onAutreParti: () => void
}

// Appels possibles sur cet appareil (version installée, pas Expo Go ni web)
export function appelsDisponibles(): boolean {
  return Platform.OS !== 'web' && !isRunningInExpoGo()
}

async function autoriserMicro(): Promise<void> {
  if (Platform.OS !== 'android') return // iPhone : demande faite par le moteur
  const resultat = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
    title: 'Micro',
    message: 'Keyli a besoin du micro pour cet appel.',
    buttonPositive: 'Autoriser',
    buttonNegative: 'Refuser',
  })
  if (resultat !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Autorisez l’accès au micro dans les réglages du téléphone pour appeler.')
  }
}

export async function rejoindreAppel(acces: AccesAppel, rappels: Rappels): Promise<SessionAudio> {
  if (!appelsDisponibles()) {
    throw new Error('Les appels fonctionnent dans l’application Keyli installée depuis la boutique.')
  }
  await autoriserMicro()

  // Chargement tardif : le module natif n'est lu qu'ici
  const agora = require('react-native-agora') as typeof import('react-native-agora')
  const moteur: IRtcEngine = agora.createAgoraRtcEngine()
  moteur.initialize({
    appId: acces.appId,
    channelProfile: agora.ChannelProfileType.ChannelProfileCommunication,
  })

  return new Promise<SessionAudio>((resoudre, rejeter) => {
    let rejoint = false
    const fermer = () => {
      moteur.unregisterEventHandler(ecouteur)
      moteur.leaveChannel()
      moteur.release()
    }
    const echec = (detail: unknown) => {
      if (rejoint) return
      rejoint = true
      clearTimeout(delai)
      // Détail technique gardé pour le débogage, message clair pour la personne
      console.warn('Agora : connexion impossible', detail)
      fermer()
      rejeter(new Error('Connexion à l’appel impossible. Vérifiez votre réseau et réessayez.'))
    }
    const ecouteur: IRtcEngineEventHandler = {
      onJoinChannelSuccess: () => {
        if (rejoint) return
        rejoint = true
        clearTimeout(delai)
        resoudre({
          couperMicro: (coupe) => moteur.muteLocalAudioStream(coupe),
          hautParleur: (actif) => moteur.setEnableSpeakerphone(actif),
          quitter: fermer,
        })
      },
      onUserJoined: () => rappels.onAutreConnecte(),
      onUserOffline: () => rappels.onAutreParti(),
      onError: (code, message) => echec({ code, message }),
      onConnectionStateChanged: (_c, etat, raison) => {
        if (etat === agora.ConnectionStateType.ConnectionStateFailed) echec({ etat, raison })
      },
    }
    // Sans réponse du réseau en 20 s : abandon
    const delai = setTimeout(() => echec('délai dépassé'), 20_000)
    moteur.registerEventHandler(ecouteur)
    moteur.enableAudio()
    // Appel à l'oreille par défaut, comme un appel téléphonique
    moteur.setDefaultAudioRouteToSpeakerphone(false)
    const code = moteur.joinChannel(acces.jeton, acces.canal, acces.uid, {
      clientRoleType: agora.ClientRoleType.ClientRoleBroadcaster,
      publishMicrophoneTrack: true,
      autoSubscribeAudio: true,
      autoSubscribeVideo: false,
      publishCameraTrack: false,
    })
    if (code < 0) echec({ code })
  })
}
