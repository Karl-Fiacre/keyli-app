// Mises à jour de l'application (demande du porteur, 2026-12-19) : fenêtre à
// l'ouverture quand une version plus récente est publiée, et recherche
// manuelle depuis le profil.
import { useEffect, useState } from 'react'
import { AppState, BackHandler, StyleSheet, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import Ionicons from '@expo/vector-icons/Ionicons'
import { estReportee, noterReport } from '@/partage/lib/versionApp'
import { plateforme } from '@/plateforme'
import { Bouton, Message, Texte, Titre } from '@mobile/composants/base'
import { chercherMiseAJour, ouvrirBoutique, versionInstallee } from '@mobile/services/native/miseAJour'
import { couleurs, espaces, ombreCarte, rayons } from '@mobile/theme/tokens'

const CLE_REPORT = 'keyli.maj_reportee'
const FRAICHEUR = 6 * 60 * 60_000

const useMiseAJour = () =>
  useQuery({
    queryKey: ['mise-a-jour-app'],
    queryFn: chercherMiseAJour,
    enabled: !!versionInstallee,
    staleTime: FRAICHEUR,
    gcTime: Infinity,
  })

// Vue posée sur la navigation, et non une Modal : un appel entrant (Modal)
// doit toujours pouvoir s'afficher par-dessus.
export function FenetreMiseAJour() {
  const { data: version, dataUpdatedAt, refetch } = useMiseAJour()
  const [fermee, setFermee] = useState<string | null>(null)
  const visible =
    !!version &&
    version !== fermee &&
    !estReportee(plateforme.stockage.lire(CLE_REPORT), version, Date.now())

  // L'application reste souvent ouverte des jours : nouvelle recherche au retour
  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active' && versionInstallee && Date.now() - dataUpdatedAt > FRAICHEUR) void refetch()
    })
    return () => abonnement.remove()
  }, [dataUpdatedAt, refetch])

  const plusTard = () => {
    if (!version) return
    plateforme.stockage.ecrire(CLE_REPORT, noterReport(version, Date.now()))
    setFermee(version)
  }

  // Bouton retour d'Android : comme « Plus tard »
  useEffect(() => {
    if (!visible) return
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      plusTard()
      return true
    })
    return () => abonnement.remove()
  })

  if (!visible) return null
  return (
    <View style={styles.voile} accessibilityViewIsModal>
      <View style={styles.fenetre}>
        <View style={styles.icone}>
          <Ionicons name="cloud-download-outline" size={28} color={couleurs.turquoise} />
        </View>
        <Titre>Mise à jour disponible</Titre>
        <Texte attenue>
          Keyli {version} est disponible. Vous utilisez la version {versionInstallee}. Mettez à jour pour profiter des
          dernières améliorations.
        </Texte>
        <Bouton libelle="Mettre à jour" onPress={() => void ouvrirBoutique()} />
        <Bouton libelle="Plus tard" variante="lien" onPress={plusTard} />
      </View>
    </View>
  )
}

// Profil : version installée et recherche à la demande
export function RechercheMiseAJour() {
  const { data: version, isError, isFetching, refetch } = useMiseAJour()
  const [demandee, setDemandee] = useState(false)
  if (!versionInstallee) return null
  return (
    <View style={styles.recherche}>
      {version ? (
        <Bouton libelle={`Installer la version ${version}`} onPress={() => void ouvrirBoutique()} />
      ) : (
        <Bouton
          libelle="Rechercher une mise à jour"
          variante="lien"
          chargement={demandee && isFetching}
          onPress={() => {
            setDemandee(true)
            void refetch()
          }}
        />
      )}
      {demandee && !isFetching && isError ? (
        <Message>Recherche impossible. Vérifiez votre connexion et réessayez.</Message>
      ) : null}
      {demandee && !isFetching && !isError && !version ? (
        <Message type="succes">Votre application est à jour.</Message>
      ) : null}
      <Text style={styles.version}>Keyli {versionInstallee}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  voile: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    padding: espaces.xl,
    backgroundColor: couleurs.navyLogo + 'b3',
  },
  fenetre: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: espaces.m,
    padding: espaces.xl,
    borderRadius: rayons.carte,
    backgroundColor: couleurs.fond,
    ...ombreCarte,
  },
  icone: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.turquoiseFond,
  },
  recherche: { gap: espaces.s },
  version: { fontSize: 13, color: couleurs.attenue, textAlign: 'center' },
})
