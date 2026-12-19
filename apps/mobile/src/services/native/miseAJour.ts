// Recherche d'une version plus récente de Keyli et ouverture de la boutique.
// iPhone : version publiée, demandée à Apple. Android : Google n'offre pas
// cette consultation, la version est annoncée par le site
// (public/version-android.json, à modifier une fois la version publiée).
import { Linking, Platform } from 'react-native'
import * as Application from 'expo-application'
import { versionAndroid, versionAppStore, versionPlusRecente } from '@/partage/lib/versionApp'
import { plateforme } from '@/plateforme'

const IDENTIFIANT = 'com.keyli.app'
const APP_STORE = 'https://apps.apple.com/app/id6832900979'
const GOOGLE_PLAY = `https://play.google.com/store/apps/details?id=${IDENTIFIANT}`

// null dans Expo Go et dans l'aperçu navigateur : rien à mettre à jour
export const versionInstallee = Application.applicationId === IDENTIFIANT ? Application.nativeApplicationVersion : null

// Version plus récente disponible, ou null si l'application est à jour
export async function chercherMiseAJour(): Promise<string | null> {
  if (!versionInstallee) return null
  const ios = Platform.OS === 'ios'
  const adresse = ios
    ? `https://itunes.apple.com/lookup?bundleId=${IDENTIFIANT}&country=ci`
    : plateforme.urlApp('/version-android.json')
  const arret = new AbortController()
  const minuteur = setTimeout(() => arret.abort(), 10_000)
  try {
    const reponse = await fetch(adresse, { cache: 'no-store', signal: arret.signal })
    if (!reponse.ok) throw new Error(`Recherche de mise à jour : réponse ${reponse.status}`)
    const contenu: unknown = await reponse.json()
    const publiee = ios ? versionAppStore(contenu) : versionAndroid(contenu)
    if (!publiee) throw new Error('Recherche de mise à jour : réponse illisible')
    return versionPlusRecente(publiee, versionInstallee) ? publiee : null
  } finally {
    clearTimeout(minuteur)
  }
}

export const ouvrirBoutique = () => Linking.openURL(Platform.OS === 'ios' ? APP_STORE : GOOGLE_PLAY)
