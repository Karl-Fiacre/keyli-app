// Appels audio dans l'application (docs/MODULES/appels.md) : mêmes règles
// que le web (src/components/appels/FournisseurAppels.tsx), un seul appel à
// la fois. Monté au-dessus de la navigation (App.tsx) : changer d'écran,
// ou le verrou Face ID au retour, ne coupe pas la conversation.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Alert, AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAppel,
  useAppelEntrant,
  useDecrocher,
  useLancerAppel,
  useRaccrocher,
  useRefuserAppel,
} from '@/partage/hooks/useAppels'
import { appelOuvert, dureeAppel, libelleEtatAppel, type AccesAppel } from '@/partage/lib/appels'
import { messageErreur } from '@/partage/lib/erreurs'
import { appelsDisponibles, rejoindreAppel, type SessionAudio } from '@mobile/services/native/audioAgora'
import { Bouton } from '@mobile/composants/base'
import { couleurs, espaces, polices, rayons } from '@mobile/theme/tokens'

interface AppelEnCours {
  acces: AccesAppel
  nom: string
  jeSuisAppelant: boolean
}

interface ContexteAppels {
  appeler: (p: { interlocuteur: string; propertyId: string | null; nom: string }) => void
  lancement: boolean
  occupe: boolean
}

const Contexte = createContext<ContexteAppels | null>(null)

export function useAppelsMobile(): ContexteAppels {
  const c = useContext(Contexte)
  if (!c) throw new Error('useAppelsMobile hors de FournisseurAppels')
  return c
}

export function FournisseurAppels({ children }: { children: ReactNode }) {
  const [enCours, setEnCours] = useState<AppelEnCours | null>(null)
  const client = useQueryClient()
  const lancer = useLancerAppel()
  const decrocher = useDecrocher()
  const refuser = useRefuserAppel()
  const entrant = useAppelEntrant()

  // Retour dans l'application (notification touchée) : l'appel qui sonne
  // est relu tout de suite
  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') void client.invalidateQueries({ queryKey: ['appel-entrant'] })
    })
    return () => abonnement.remove()
  }, [client])

  const appeler = useCallback<ContexteAppels['appeler']>(
    ({ interlocuteur, propertyId, nom }) => {
      if (enCours || lancer.isPending) return
      // Ne pas faire sonner l'autre si ce téléphone ne peut pas parler
      if (!appelsDisponibles()) {
        Alert.alert('Appel indisponible', 'Les appels fonctionnent dans l’application Keyli installée depuis la boutique.')
        return
      }
      lancer.mutate(
        { interlocuteur, propertyId },
        {
          onSuccess: (acces) => setEnCours({ acces, nom, jeSuisAppelant: true }),
          onError: (e) => Alert.alert('Appel impossible', messageErreur(e)),
        },
      )
    },
    [enCours, lancer],
  )

  const valeur = useMemo<ContexteAppels>(
    () => ({ appeler, lancement: lancer.isPending, occupe: !!enCours }),
    [appeler, lancer.isPending, enCours],
  )

  return (
    <Contexte.Provider value={valeur}>
      {children}
      {enCours ? (
        <EcranAppel {...enCours} onFerme={() => setEnCours(null)} />
      ) : entrant ? (
        <Sonnerie
          nom={entrant.nom}
          erreur={decrocher.isError ? messageErreur(decrocher.error) : null}
          enCours={decrocher.isPending || refuser.isPending}
          onDecrocher={() =>
            decrocher.mutate(entrant.appel.id, {
              onSuccess: (acces) => setEnCours({ acces, nom: entrant.nom, jeSuisAppelant: false }),
            })
          }
          onRefuser={() => refuser.mutate(entrant.appel.id)}
        />
      ) : null}
    </Contexte.Provider>
  )
}

function BoutonRond({
  icone,
  libelle,
  onPress,
  danger = false,
  actif = false,
  desactive = false,
}: {
  icone: keyof typeof Ionicons.glyphMap
  libelle: string
  onPress: () => void
  danger?: boolean
  actif?: boolean
  desactive?: boolean
}) {
  return (
    <View style={styles.colonneBouton}>
      <Pressable
        onPress={onPress}
        disabled={desactive}
        accessibilityRole="button"
        accessibilityLabel={libelle}
        accessibilityState={{ disabled: desactive, selected: actif }}
        style={({ pressed }) => [
          styles.rond,
          danger ? styles.rondDanger : actif ? styles.rondActif : styles.rondNeutre,
          (pressed || desactive) && styles.presse,
        ]}
      >
        <Ionicons name={icone} size={28} color={danger || actif ? couleurs.surPrimaire : couleurs.primaire} />
      </Pressable>
      <Text style={styles.libelleRond}>{libelle}</Text>
    </View>
  )
}

// Appel entrant : plein écran, au-dessus de toute l'application
function Sonnerie({
  nom,
  erreur,
  enCours,
  onDecrocher,
  onRefuser,
}: {
  nom: string
  erreur: string | null
  enCours: boolean
  onDecrocher: () => void
  onRefuser: () => void
}) {
  return (
    <Modal animationType="slide" onRequestClose={onRefuser}>
      <SafeAreaView style={styles.ecran}>
        <View style={styles.haut}>
          <Text style={styles.surtitre}>Appel Keyli</Text>
          <Text style={styles.nom} numberOfLines={2}>
            {nom}
          </Text>
          <Text style={styles.etat}>vous appelle</Text>
          {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
        </View>
        <View style={styles.boutons}>
          <BoutonRond icone="close" libelle="Refuser" danger onPress={onRefuser} desactive={enCours} />
          <BoutonRond icone="call" libelle="Répondre" actif onPress={onDecrocher} desactive={enCours} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

// Appel lancé ou décroché : état, durée, micro, haut-parleur, raccrocher
function EcranAppel({ acces, nom, jeSuisAppelant, onFerme }: AppelEnCours & { onFerme: () => void }) {
  const id = acces.appel.id
  const suivi = useAppel(id)
  const { mutate: terminer, isPending: raccrochage } = useRaccrocher()
  const statut = suivi.data?.statut ?? acces.appel.statut
  const decroche = suivi.data?.decroche_at ?? acces.appel.decroche_at
  const [connecte, setConnecte] = useState(false)
  const [coupe, setCoupe] = useState(false)
  const [hautParleur, setHautParleur] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [maintenant, setMaintenant] = useState(() => Date.now())
  const session = useRef<SessionAudio | null>(null)

  // Micro et écouteur branchés dès l'ouverture ; libérés en sortant
  useEffect(() => {
    let ferme = false
    rejoindreAppel(acces, {
      onAutreConnecte: () => setConnecte(true),
      // L'autre a quitté sans raccrocher (réseau, application fermée) : on clôt
      onAutreParti: () => terminer(id),
    })
      .then((s) => {
        if (ferme) s.quitter()
        else session.current = s
      })
      .catch((e: Error) => {
        setErreur(e.message)
        terminer(id)
      })
    return () => {
      ferme = true
      session.current?.quitter()
      session.current = null
    }
  }, [acces, id, terminer])

  // Fin de l'appel : son coupé, écran refermé 2 s plus tard (sauf erreur à lire)
  const fini = !appelOuvert(statut)
  useEffect(() => {
    if (fini) {
      session.current?.quitter()
      session.current = null
      if (erreur) return
      const t = setTimeout(onFerme, 2_000)
      return () => clearTimeout(t)
    }
    const t = setInterval(() => setMaintenant(Date.now()), 1_000)
    return () => clearInterval(t)
  }, [fini, onFerme, erreur])

  const duree = statut === 'en_cours' && decroche ? dureeAppel((maintenant - new Date(decroche).getTime()) / 1000) : null

  return (
    <Modal animationType="slide" onRequestClose={() => (fini ? onFerme() : terminer(id))}>
      <SafeAreaView style={styles.ecran}>
        <View style={styles.haut}>
          <Text style={styles.nom} numberOfLines={2}>
            {nom}
          </Text>
          <Text style={styles.etat} accessibilityLiveRegion="polite">
            {libelleEtatAppel(statut, jeSuisAppelant, connecte)}
            {duree ? ` · ${duree}` : ''}
          </Text>
          {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
        </View>
        {fini && erreur ? (
          <View style={styles.fermer}>
            <Bouton libelle="Fermer" variante="secondaire" onPress={onFerme} />
          </View>
        ) : (
          <View style={styles.boutons}>
            <BoutonRond
              icone={coupe ? 'mic-off' : 'mic'}
              libelle={coupe ? 'Micro coupé' : 'Micro'}
              actif={coupe}
              desactive={fini}
              onPress={() => {
                const c = !coupe
                setCoupe(c)
                session.current?.couperMicro(c)
              }}
            />
            <BoutonRond
              icone="call"
              libelle="Raccrocher"
              danger
              desactive={fini || raccrochage}
              onPress={() => terminer(id)}
            />
            <BoutonRond
              icone="volume-high"
              libelle="Haut-parleur"
              actif={hautParleur}
              desactive={fini}
              onPress={() => {
                const h = !hautParleur
                setHautParleur(h)
                session.current?.hautParleur(h)
              }}
            />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.navyLogo, justifyContent: 'space-between', padding: espaces.xl },
  haut: { alignItems: 'center', marginTop: espaces.xxl * 2, gap: espaces.s },
  surtitre: { color: couleurs.texteClair, fontSize: 13, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  nom: { color: couleurs.surPrimaire, fontSize: 30, fontFamily: polices.titre, textAlign: 'center' },
  etat: { color: couleurs.texteClair, fontSize: 16 },
  erreur: {
    marginTop: espaces.l,
    color: couleurs.erreurTexte,
    backgroundColor: couleurs.erreurFond,
    borderRadius: rayons.carte,
    padding: espaces.m,
    textAlign: 'center',
    overflow: 'hidden',
  },
  boutons: { flexDirection: 'row', justifyContent: 'space-evenly', marginBottom: espaces.xxl },
  fermer: { marginBottom: espaces.xxl },
  colonneBouton: { alignItems: 'center', gap: espaces.s },
  rond: { width: 68, height: 68, borderRadius: rayons.pilule, alignItems: 'center', justifyContent: 'center' },
  rondNeutre: { backgroundColor: couleurs.fond },
  rondActif: { backgroundColor: couleurs.turquoise },
  rondDanger: { backgroundColor: couleurs.erreur },
  presse: { opacity: 0.6 },
  libelleRond: { color: couleurs.texteClair, fontSize: 13 },
})
