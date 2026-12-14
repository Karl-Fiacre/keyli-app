// Fil d'une conversation dans l'application : mêmes règles que le web
// (FilConversation) — messages du plus ancien au plus récent, marquage « lu »
// à l'ouverture réelle, réponse (la base refuse tout démarchage à froid).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useSession } from '@/partage/hooks/useSession'
import { useFil, useMarquerLu, useRepondre } from '@/partage/hooks/useMessagerie'
import { messageErreur } from '@/partage/lib/erreurs'
import { Chargement, Message, Texte } from '@mobile/composants/base'
import { couleurs, espaces, rayons } from '@mobile/theme/tokens'
import type { ParamsRacine } from '@mobile/navigation/types'
import { Signalement } from '@mobile/composants/Signalement'
import { useBloquer, useDebloquer, useEstBloque } from '@/partage/hooks/useBlocages'
import { useAppelsMobile } from '@mobile/composants/FournisseurAppels'

// Jour/mois et heure d'un message
function horodatage(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${deux(d.getDate())}/${deux(d.getMonth() + 1)} ${deux(d.getHours())}:${deux(d.getMinutes())}`
}

export default function Conversation({ route, navigation }: NativeStackScreenProps<ParamsRacine, 'Conversation'>) {
  const { propertyId, interlocuteur, nom, titre } = route.params
  const { session } = useSession()
  const moi = session?.user.id
  const fil = useFil(propertyId, interlocuteur)
  const { mutate: marquer } = useMarquerLu()
  const repondre = useRepondre()
  const [message, setMessage] = useState('')
  const dejaMarque = useRef<string | undefined>(undefined)
  const [signaler, setSignaler] = useState(false)
  const bloque = useEstBloque(interlocuteur)
  const { mutate: bloquer } = useBloquer()
  const { mutate: debloquer } = useDebloquer()
  const nomAffiche = nom ?? 'cet utilisateur'
  const { appeler, lancement, occupe } = useAppelsMobile()

  // Menu « … » : signaler ou bloquer l'interlocuteur (exigence des boutiques)
  useLayoutEffect(() => {
    const confirmerBlocage = () =>
      Alert.alert(
        `Bloquer ${nomAffiche} ?`,
        'Vous ne pourrez plus vous écrire. Vous pourrez le débloquer depuis votre profil.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Bloquer', style: 'destructive', onPress: () => bloquer(interlocuteur) },
        ],
      )
    const ouvrirMenu = () =>
      Alert.alert(nomAffiche, undefined, [
        { text: 'Signaler', onPress: () => setSignaler(true) },
        bloque
          ? { text: 'Débloquer', onPress: () => debloquer(interlocuteur) }
          : { text: 'Bloquer', style: 'destructive', onPress: confirmerBlocage },
        { text: 'Annuler', style: 'cancel' },
      ])
    navigation.setOptions({
      title: nom ?? 'Conversation',
      headerRight: () => (
        <View style={styles.actionsEntete}>
          {/* Appel audio par Keyli (Agora), sans révéler les numéros */}
          {!bloque && (
            <Pressable
              onPress={() => appeler({ interlocuteur, propertyId, nom: nom ?? 'Votre interlocuteur' })}
              disabled={occupe || lancement}
              accessibilityRole="button"
              accessibilityLabel={`Appeler ${nomAffiche}`}
              accessibilityState={{ disabled: occupe || lancement, busy: lancement }}
              hitSlop={12}
              style={(occupe || lancement) && styles.inactif}
            >
              <Ionicons name="call-outline" size={22} color={couleurs.texte} />
            </Pressable>
          )}
          <Pressable onPress={ouvrirMenu} accessibilityRole="button" accessibilityLabel="Signaler ou bloquer" hitSlop={12}>
            <Ionicons name="ellipsis-horizontal" size={22} color={couleurs.texte} />
          </Pressable>
        </View>
      ),
    })
  }, [navigation, nom, nomAffiche, bloque, interlocuteur, propertyId, bloquer, debloquer, appeler, lancement, occupe])

  const messages = fil.data ?? []
  // Dernier message reçu encore non lu : déclenche le marquage, une seule fois
  const dernierNonLu = [...messages].reverse().find((m) => m.to_user === moi && !m.read)?.id
  useEffect(() => {
    if (!dernierNonLu || dejaMarque.current === dernierNonLu) return
    dejaMarque.current = dernierNonLu
    marquer({ propertyId, interlocuteur })
  }, [dernierNonLu, propertyId, interlocuteur, marquer])

  const envoyer = () => {
    const texte = message.trim()
    if (!texte || repondre.isPending) return
    repondre.mutate({ propertyId, interlocuteur, message: texte }, { onSuccess: () => setMessage('') })
  }

  if (fil.isPending) return <Chargement />

  return (
    <SafeAreaView style={styles.ecran} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.plein}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {propertyId ? (
          <Pressable
            // Lien vers l'annonce depuis la messagerie, comme sur le web (source
            // limitée en base aux valeurs des statistiques de conversion)
            onPress={() => navigation.navigate('FicheAnnonce', { id: propertyId, source: 'lien_direct' })}
            accessibilityRole="link"
            style={({ pressed }) => [styles.annonce, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="home-outline" size={16} color={couleurs.bleuLogo} />
            <Text style={styles.texteAnnonce} numberOfLines={1}>
              {titre ?? "Voir l'annonce"}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={couleurs.bleuLogo} />
          </Pressable>
        ) : null}

        {/* Liste inversée : le dernier message reste en bas, au-dessus du clavier */}
        <FlatList
          data={[...messages].reverse()}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.fil}
          ListEmptyComponent={
            fil.isError ? (
              <Message>{messageErreur(fil.error)}</Message>
            ) : (
              <Texte attenue>Aucun message pour le moment.</Texte>
            )
          }
          renderItem={({ item: m }) => {
            const deMoi = m.from_user === moi
            return (
              <View style={[styles.bulle, deMoi ? styles.bulleMoi : styles.bulleAutre]}>
                <Text style={[styles.corps, deMoi && { color: couleurs.surPrimaire }]}>{m.body}</Text>
                <Text style={[styles.heure, deMoi && { color: couleurs.texteClair }]}>
                  {horodatage(m.created_at)}
                  {deMoi && m.read ? ' · Lu' : ''}
                </Text>
              </View>
            )
          }}
        />

        {repondre.isError ? (
          <View style={styles.erreur}>
            <Message>{messageErreur(repondre.error)}</Message>
          </View>
        ) : null}

        {bloque ? (
          <View style={styles.saisie}>
            <Texte attenue>Vous avez bloqué cet utilisateur : vous ne pouvez plus vous écrire.</Texte>
          </View>
        ) : (
          <View style={styles.saisie}>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Écrire un message…"
              placeholderTextColor={couleurs.attenue}
              accessibilityLabel="Votre réponse"
              multiline
              maxLength={2000}
              style={styles.champ}
            />
            <Pressable
              onPress={envoyer}
              disabled={!message.trim() || repondre.isPending}
              accessibilityRole="button"
              accessibilityLabel="Envoyer"
              style={({ pressed }) => [
                styles.envoyer,
                (pressed || !message.trim() || repondre.isPending) && { opacity: 0.5 },
              ]}
            >
              <Ionicons name="send" size={18} color={couleurs.surPrimaire} />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
      <Signalement
        cible={{ type: 'utilisateur', utilisateurId: interlocuteur, nom: nomAffiche }}
        visible={signaler}
        onFermer={() => setSignaler(false)}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  actionsEntete: { flexDirection: 'row', alignItems: 'center', gap: espaces.xl },
  inactif: { opacity: 0.4 },
  ecran: { flex: 1, backgroundColor: couleurs.fond },
  plein: { flex: 1 },
  annonce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingHorizontal: espaces.l,
    paddingVertical: espaces.m,
    backgroundColor: couleurs.secondaire,
  },
  texteAnnonce: { flex: 1, fontSize: 14, fontWeight: '600', color: couleurs.bleuLogo },
  fil: { padding: espaces.l, gap: espaces.s, flexGrow: 1 },
  bulle: { maxWidth: '80%', borderRadius: rayons.champ, paddingHorizontal: espaces.m, paddingVertical: espaces.s },
  bulleMoi: { alignSelf: 'flex-end', backgroundColor: couleurs.primaire },
  bulleAutre: { alignSelf: 'flex-start', backgroundColor: couleurs.secondaire },
  corps: { fontSize: 15, lineHeight: 21, color: couleurs.texte },
  heure: { marginTop: 2, fontSize: 11, textAlign: 'right', color: couleurs.attenue },
  erreur: { paddingHorizontal: espaces.l },
  saisie: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: espaces.s,
    padding: espaces.m,
    borderTopWidth: 1,
    borderTopColor: couleurs.bordure,
  },
  champ: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: couleurs.bordure,
    borderRadius: rayons.champ,
    paddingHorizontal: espaces.m,
    paddingTop: espaces.s + 2,
    paddingBottom: espaces.s + 2,
    fontSize: 16,
    color: couleurs.texte,
  },
  envoyer: {
    width: 44,
    height: 44,
    borderRadius: rayons.pilule,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.primaire,
  },
})
