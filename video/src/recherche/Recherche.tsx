import React from 'react'
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion'
import { Eclat, Fond, Scene, T, type Passage } from './elements'
import { Annonceur, Carte, Confiance, Desordre, Ouverture, Partout, Sejour, Signature } from './scenes'

// Coupes du film, en images (30 par seconde), partagées avec
// scripts/musique-recherche.py : les changer oblige à refaire la musique.
const COUPES = [0, 210, 420, 750, 1050, 1380, 1680, 1980, 2250]
const PASSAGES: Passage[] = ['fondu', 'zoom', 'zoom', 'retourne', 'fouet', 'leve', 'fouet', 'fondu', 'fondu']
const SCENES = [Desordre, Ouverture, Carte, Confiance, Sejour, Annonceur, Partout, Signature]
export const DUREE_RECHERCHE = COUPES[COUPES.length - 1]

// Publicité « La recherche » (75 s), sur le modèle de la vidéo SGE PME
export const Recherche: React.FC = () => (
  <AbsoluteFill style={{ overflow: 'hidden' }}>
    <Fond />
    {SCENES.map((Contenu, i) => {
      const derniere = i === SCENES.length - 1
      const de = COUPES[i] - (i ? T / 2 : 0)
      const duree = COUPES[i + 1] + (derniere ? 0 : T / 2) - de
      return (
        <Sequence key={i} from={de} durationInFrames={duree} name={`Scène ${i + 1}`}>
          {/* La dernière scène ne sort pas : elle finit sur son propre noir */}
          <Scene duree={duree + (derniere ? 99 : 0)} entree={PASSAGES[i]} sortie={PASSAGES[i + 1]}>
            <Contenu />
          </Scene>
        </Sequence>
      )
    })}
    {[COUPES[1], COUPES[7]].map((c) => (
      <Sequence key={c} from={c - 13} durationInFrames={26}>
        <Eclat />
      </Sequence>
    ))}
    <Audio src={staticFile('recherche.wav')} />
  </AbsoluteFill>
)
