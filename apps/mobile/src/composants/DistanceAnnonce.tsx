// Distance entre le chercheur et le logement, à sa demande. Même règle que le
// web : position APPROXIMATIVE de l'annonce, arrondie au demi-kilomètre, en
// ligne droite. La position du téléphone n'est ni envoyée ni enregistrée.
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { usePositionsAnnonces } from '@/partage/hooks/useRecherche'
import { messageErreur } from '@/partage/lib/erreurs'
import { distanceKm, libelleDistance, type PointGps } from '@/partage/lib/recherche'
import { positionActuelle } from '@mobile/services/native/position'
import { Bouton, Message } from '@mobile/composants/base'
import { couleurs, espaces } from '@mobile/theme/tokens'

export function DistanceAnnonce({ propertyId }: { propertyId: string }) {
  const [moi, setMoi] = useState<PointGps | null>(null)
  const [recherche, setRecherche] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const positions = usePositionsAnnonces([propertyId], !!moi)

  const calculer = async () => {
    setErreur(null)
    setRecherche(true)
    try {
      const p = await positionActuelle(
        "Keyli n'a pas accès à votre position. Autorisez la localisation dans les réglages du téléphone pour voir la distance.",
      )
      setMoi({ lat: p.latitude, lng: p.longitude })
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setRecherche(false)
    }
  }

  const bien = positions.data?.get(propertyId)
  const distance = moi && bien ? libelleDistance(distanceKm(moi, bien)) : null
  const message = erreur ?? (positions.error ? messageErreur(positions.error) : null)

  return (
    <View style={styles.zone}>
      {distance ? (
        <View style={styles.ligne}>
          <Ionicons name="locate" size={17} color={couleurs.turquoise} />
          <Text style={styles.texte}>
            {distance} de vous <Text style={styles.note}>(en ligne droite)</Text>
          </Text>
        </View>
      ) : (
        <Bouton
          libelle="À quelle distance de moi ?"
          variante="secondaire"
          onPress={() => (moi ? void positions.refetch() : void calculer())}
          chargement={recherche || (!!moi && positions.isFetching)}
        />
      )}
      {message ? <Message>{message}</Message> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  zone: { gap: espaces.s, marginTop: espaces.s },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs + 2 },
  texte: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: couleurs.texte },
  note: { fontWeight: '400', color: couleurs.attenue },
})
