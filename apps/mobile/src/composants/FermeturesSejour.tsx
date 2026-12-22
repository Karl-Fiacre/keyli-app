// Nuits fermées par l'hôte (client pris hors de Keyli, travaux…) : un
// logement entier, ou un nombre de chambres d'un type. Mêmes règles que le
// web (src/components/reservation/FermeturesSejour.tsx), vérifiées en base.
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useFermerNuits, useFermetures, useRouvrirNuits } from '@/partage/hooks/useDisponibilite'
import { useActiverChambre, useTypesChambres } from '@/partage/hooks/useReservations'
import { messageErreur } from '@/partage/lib/erreurs'
import { formatJourCourt, nuitsEntre, pluriel } from '@/partage/lib/sejour'
import { Bouton, Champ, Choix, Message, Texte } from '@mobile/composants/base'
import { CalendrierSejour } from '@mobile/composants/CalendrierSejour'
import { couleurs, espaces, rayons } from '@mobile/theme/tokens'

export function FermeturesSejour({ propertyId, hotelier }: { propertyId: string; hotelier: boolean }) {
  const chambres = useTypesChambres(hotelier ? propertyId : undefined, true)
  const activer = useActiverChambre(propertyId)
  const fermetures = useFermetures(propertyId)
  const fermer = useFermerNuits(propertyId)
  const rouvrir = useRouvrirNuits(propertyId)
  const [choix, setChoix] = useState<string | null>(null)
  const [nombre, setNombre] = useState('1')
  const [debut, setDebut] = useState<string | null>(null)
  const [fin, setFin] = useState<string | null>(null)

  const type = hotelier ? (chambres.data?.find((c) => c.id === choix) ?? chambres.data?.[0]) : undefined
  const quantite = type?.quantite ?? 1
  const n = Number(nombre)
  const nombreValide = !hotelier || (Number.isInteger(n) && n >= 1 && n <= quantite)
  const erreur = chambres.error ?? activer.error ?? fermer.error ?? rouvrir.error ?? fermetures.error

  const valider = () => {
    if (!debut || !fin || !nombreValide || (hotelier && !type)) return
    fermer.mutate(
      { chambreId: type?.id ?? null, debut, fin, chambres: hotelier ? n : 1 },
      {
        onSuccess: () => {
          setDebut(null)
          setFin(null)
        },
      },
    )
  }

  if (hotelier && chambres.data?.length === 0) {
    return <Texte attenue>Ajoutez d'abord vos types de chambres sur le site, dans « Mes annonces ».</Texte>
  }

  return (
    <View style={{ gap: espaces.m }}>
      {hotelier ? (
        <View style={{ gap: espaces.s }}>
          <Text style={styles.sousTitre}>Vos chambres</Text>
          {chambres.data?.map((c) => (
            <View key={c.id} style={styles.ligne}>
              <Text style={styles.texteLigne}>
                {c.nom} · {pluriel(c.quantite, 'chambre')}
                {c.actif ? '' : ' (indisponible)'}
              </Text>
              <Bouton
                libelle={c.actif ? 'Rendre indisponible' : 'Remettre disponible'}
                variante="lien"
                desactive={activer.isPending}
                onPress={() => activer.mutate({ id: c.id, actif: !c.actif })}
              />
            </View>
          ))}
        </View>
      ) : null}

      <Texte attenue>
        Indiquez les nuits déjà prises hors de Keyli : elles ne seront plus proposées. Les réservations acceptées sur
        Keyli sont déjà comptées.
      </Texte>
      {hotelier && type ? (
        <>
          <Choix
            libelle="Type de chambre"
            options={(chambres.data ?? []).map((c) => ({ valeur: c.id, libelle: c.nom }))}
            valeur={type.id}
            onChange={(id) => {
              setChoix(id)
              setNombre('1')
            }}
          />
          <Champ
            libelle={`Chambres prises (sur ${quantite})`}
            value={nombre}
            onChangeText={setNombre}
            keyboardType="number-pad"
            maxLength={3}
            erreur={nombreValide ? undefined : `Entre 1 et ${quantite}`}
          />
        </>
      ) : null}
      <CalendrierSejour
        arrivee={debut}
        depart={fin}
        libelles={{ arrivee: 'Choisissez la première nuit prise', depart: "Choisissez le jour où c'est de nouveau libre" }}
        onChange={(a, d) => {
          setDebut(a)
          setFin(d)
        }}
      />
      {erreur ? <Message>{messageErreur(erreur)}</Message> : null}
      <Bouton
        libelle={debut && fin ? `Fermer ${pluriel(nuitsEntre(debut, fin), 'nuit')}` : 'Fermer ces nuits'}
        desactive={!debut || !fin || !nombreValide}
        chargement={fermer.isPending}
        onPress={valider}
      />

      {fermetures.data?.length ? (
        <View style={{ gap: espaces.s }}>
          <Text style={styles.sousTitre}>Périodes fermées</Text>
          {fermetures.data.map((f) => (
            <View key={f.id} style={styles.ligne}>
              <Text style={styles.texteLigne}>
                {f.types_chambres_keyli ? `${f.nb_chambres} × ${f.types_chambres_keyli.nom} · ` : ''}
                {formatJourCourt(f.date_debut)} → {formatJourCourt(f.date_fin)}
              </Text>
              <Bouton
                libelle="Rouvrir"
                variante="lien"
                desactive={rouvrir.isPending}
                onPress={() => rouvrir.mutate(f.id)}
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  sousTitre: { fontSize: 15, fontWeight: '700', color: couleurs.texte },
  ligne: {
    borderWidth: 1,
    borderColor: couleurs.bordure,
    borderRadius: rayons.champ,
    paddingHorizontal: espaces.m,
    paddingTop: espaces.s,
  },
  texteLigne: { fontSize: 14, color: couleurs.texte },
})
