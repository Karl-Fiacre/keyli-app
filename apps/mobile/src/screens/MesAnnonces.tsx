// Mes annonces (propriétaires, agences) : disponibilité de chaque bien,
// comme sur le web — hors catalogue, de nouveau disponible, vendu — et, pour
// les séjours courts, chambres et nuits déjà prises. Photos, prix des
// chambres et agents se gèrent sur le site.
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useAbonnementActif } from '@/partage/hooks/useAbonnement'
import { useMesAnnonces } from '@/partage/hooks/useAnnonces'
import { useChangerDisponibilite } from '@/partage/hooks/useDisponibilite'
import { actionsDisponibilite, etatAnnonce, LIBELLES_ETAT, type ActionDisponibilite } from '@/partage/lib/disponibilite'
import { messageErreur } from '@/partage/lib/erreurs'
import { formatXof } from '@/partage/lib/format'
import { urlPhoto } from '@/partage/lib/photos'
import { Bouton, Carte, Chargement, Ecran, Message, Texte, Titre } from '@mobile/composants/base'
import { FermeturesSejour } from '@mobile/composants/FermeturesSejour'
import { couleurs, espaces, rayons } from '@mobile/theme/tokens'
import type { ParamsRacine } from '@mobile/navigation/types'

type Props = NativeStackScreenProps<ParamsRacine, 'MesAnnonces'>
type Annonce = NonNullable<ReturnType<typeof useMesAnnonces>['data']>[number]

export default function MesAnnonces({ navigation }: Props) {
  const annonces = useMesAnnonces()
  const abonnement = useAbonnementActif()
  // Sans abonnement en cours, la base masque les annonces au public
  const masquees = !abonnement.isPending && !abonnement.data

  if (annonces.isPending) return <Chargement />
  return (
    <Ecran>
      <Titre>Mes annonces</Titre>
      <Texte attenue>Indiquez ici ce qui est disponible, pris ou vendu.</Texte>
      {annonces.isError ? <Message>{messageErreur(annonces.error)}</Message> : null}
      {annonces.data?.length === 0 ? (
        <>
          <Texte>Vous n'avez pas encore publié d'annonce.</Texte>
          <Bouton libelle="Publier une annonce" onPress={() => navigation.navigate('PublierAnnonce')} />
        </>
      ) : null}
      {annonces.data?.map((a) => (
        <CarteBien
          key={a.id}
          annonce={a}
          masquee={masquees}
          onOuvrir={() => navigation.navigate('FicheAnnonce', { id: a.id, source: 'lien_direct' })}
        />
      ))}
    </Ecran>
  )
}

function CarteBien({ annonce: a, masquee, onOuvrir }: { annonce: Annonce; masquee: boolean; onOuvrir: () => void }) {
  const changer = useChangerDisponibilite()
  const [aConfirmer, setAConfirmer] = useState<ActionDisponibilite | null>(null)
  const [dates, setDates] = useState(false)
  const etat = etatAnnonce(a, masquee)
  // Remise en vente au-delà du forfait : la base demande un accord (KY003)
  const depassement = (changer.error as { code?: string } | null)?.code === 'KY003'
  const hotelier = a.type === 'hotel' || a.type === 'auberge'

  const appliquer = (action: ActionDisponibilite, accepteDepassement = false) =>
    changer.mutate({ id: a.id, vers: action.vers, accepteDepassement }, { onSuccess: () => setAConfirmer(null) })

  return (
    <Carte style={{ gap: espaces.m }}>
      <Pressable
        onPress={onOuvrir}
        accessibilityRole="link"
        accessibilityLabel={`Voir l'annonce ${a.title}, ${LIBELLES_ETAT[etat]}`}
        style={styles.entete}
      >
        {a.main_image_url ? (
          <Image source={{ uri: urlPhoto(a.main_image_url, 240, 180) }} style={styles.photo} />
        ) : (
          <View style={[styles.photo, styles.sansPhoto]}>
            <Ionicons name="home-outline" size={24} color={couleurs.attenue} />
          </View>
        )}
        <View style={{ flex: 1, gap: espaces.xs }}>
          <Text style={styles.titre} numberOfLines={2}>
            {a.title}
          </Text>
          <Text style={styles.detail}>
            {formatXof(Number(a.price))}
            {a.status === 'a_louer' ? (a.sejour_court ? ' / nuit' : ' / mois') : ''}
          </Text>
          <Text style={[styles.etat, etat === 'en_ligne' && styles.enLigne]}>{LIBELLES_ETAT[etat]}</Text>
        </View>
      </Pressable>

      {etat === 'indisponible' ? (
        <Texte attenue>Ce bien n'apparaît plus dans les recherches. Il compte toujours dans votre forfait.</Texte>
      ) : null}
      {changer.isError ? <Message>{messageErreur(changer.error)}</Message> : null}

      {aConfirmer ? (
        <View style={{ gap: espaces.s }}>
          <Texte>{aConfirmer.confirmation}</Texte>
          <Bouton
            libelle={depassement ? 'Accepter le dépassement' : aConfirmer.libelle}
            chargement={changer.isPending}
            onPress={() => appliquer(aConfirmer, depassement)}
          />
          <Bouton
            libelle="Annuler"
            variante="lien"
            desactive={changer.isPending}
            onPress={() => {
              changer.reset()
              setAConfirmer(null)
            }}
          />
        </View>
      ) : (
        actionsDisponibilite(a).map((action) => (
          <Bouton
            key={action.vers}
            libelle={action.libelle}
            variante={action.vers === 'disponible' ? 'primaire' : 'secondaire'}
            desactive={changer.isPending}
            onPress={() => (action.confirmation ? setAConfirmer(action) : appliquer(action))}
          />
        ))
      )}

      {a.sejour_court && !a.archived_at ? (
        <>
          <Bouton
            libelle={dates ? 'Masquer les dates' : hotelier ? 'Chambres et dates prises' : 'Dates prises'}
            variante="secondaire"
            onPress={() => setDates((d) => !d)}
          />
          {dates ? <FermeturesSejour propertyId={a.id} hotelier={hotelier} /> : null}
        </>
      ) : null}
    </Carte>
  )
}

const styles = StyleSheet.create({
  entete: { flexDirection: 'row', gap: espaces.m },
  photo: { width: 96, height: 72, borderRadius: rayons.champ, backgroundColor: couleurs.secondaire },
  sansPhoto: { alignItems: 'center', justifyContent: 'center' },
  titre: { fontSize: 15, fontWeight: '700', color: couleurs.texte },
  detail: { fontSize: 14, color: couleurs.attenue },
  etat: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: espaces.s,
    paddingVertical: 2,
    borderRadius: rayons.pilule,
    overflow: 'hidden',
    backgroundColor: couleurs.secondaire,
    color: couleurs.attenue,
  },
  enLigne: { backgroundColor: couleurs.succesFond, color: couleurs.succesTexte },
})
