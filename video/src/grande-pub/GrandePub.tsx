import React from 'react'
import { AbsoluteFill, staticFile } from 'remotion'
import { Audio } from '@remotion/media'
import reperes from './reperes.json'
import { Fuite, Plan, type Passage } from './Transitions'
import { Autour, Biens, Carte, Contact, Ouverture, Plateforme, Revelation, Sejours, Signature, Verification } from './scenes'

// Grande publicité (53 s), montée sur la musique : reperes.json donne les
// coupes au montage ET à la bande-son (scripts/musique-grande-pub.py).
const SCENES: Array<[string, React.FC]> = [
  ['Ouverture', Ouverture],
  ['Révélation', Revelation],
  ['Plateforme', Plateforme],
  ['Vérification', Verification],
  ['Carte', Carte],
  ['Autour de moi', Autour],
  ['Séjours', Sejours],
  ['Contact', Contact],
  ['Tous les biens', Biens],
  ['Signature', Signature],
]
// Transition posée sur chaque coupe
const PASSAGES: Passage[] = ['secousse', 'serrure', 'fouet', 'plongee', 'volets', 'cube', 'fouet-haut', 'plongee', 'serrure']

export const GrandePub: React.FC = () => (
  <AbsoluteFill style={{ background: '#080a11' }}>
    {SCENES.map(([nom, Scene], i) => (
      <Plan
        key={nom}
        nom={nom}
        debut={i ? reperes.coupes[i - 1] : 0}
        fin={reperes.coupes[i] ?? reperes.duree}
        entree={i ? PASSAGES[i - 1] : 'aucun'}
        sortie={PASSAGES[i] ?? 'aucun'}
      >
        <Scene />
      </Plan>
    ))}
    <Fuite coupe={reperes.coupes[1]} />
    <Fuite coupe={reperes.coupes[3]} teinte="#ff9f5a" />
    <Fuite coupe={reperes.coupes[7]} />
    <Audio src={staticFile('grande-pub.wav')} />
  </AbsoluteFill>
)
