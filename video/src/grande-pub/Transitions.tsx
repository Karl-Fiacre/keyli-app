import React from 'react'
import { AbsoluteFill, Easing, Sequence, interpolate, random, useCurrentFrame, useVideoConfig } from 'remotion'
import { C } from '../theme'

// Transitions de la grande publicité, dans l'esprit d'After Effects :
// vitesse maximale exactement sur la coupe, flou de bougé dans le sens du
// mouvement. Chaque plan déborde de D/2 images de part et d'autre de sa coupe.
export type Passage = 'secousse' | 'serrure' | 'fouet' | 'fouet-haut' | 'plongee' | 'volets' | 'cube' | 'aucun'
export const D = 24

const VITE = Easing.bezier(0.83, 0, 0.17, 1)
const borne = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const

// Trou de serrure (Keyli, la clé) en polygone, pour découper l'image
function serrure(cx: number, cy: number, r: number, angle: number) {
  const pts: [number, number][] = []
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI / 2 + 0.42 + (i / 40) * (2 * Math.PI - 0.84)
    pts.push([Math.cos(a), Math.sin(a) - 0.35])
  }
  pts.push([0.78, 1.75], [-0.78, 1.75])
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  return pts.map(([x, y]) => [cx + r * (x * c - y * s), cy + r * (x * s + y * c)] as const)
}

export const Plan: React.FC<{
  debut: number
  fin: number
  entree: Passage
  sortie: Passage
  nom: string
  children: React.ReactNode
}> = ({ debut, fin, entree, sortie, nom, children }) => {
  const avant = entree === 'aucun' ? 0 : D / 2
  const apres = sortie === 'aucun' ? 0 : D / 2
  return (
    <Sequence from={debut - avant} durationInFrames={fin - debut + avant + apres} name={nom}>
      <Cadre entree={entree} sortie={sortie} longueur={fin - debut + avant + apres}>
        {/* Les scènes comptent leurs images depuis la coupe */}
        <Sequence from={avant} layout="none" name={`${nom} — contenu`}>
          {children}
        </Sequence>
        {/* Avant la coupe, la scène est déjà là, sur sa première image */}
        {avant > 0 && (
          <Sequence durationInFrames={avant} layout="none" name={`${nom} — amorce`}>
            <Fige>{children}</Fige>
          </Sequence>
        )}
      </Cadre>
    </Sequence>
  )
}

// Garde la première image de la scène pendant l'arrivée
const Fige: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame()
  return (
    <Sequence from={f} layout="none">
      {children}
    </Sequence>
  )
}

const Cadre: React.FC<{ entree: Passage; sortie: Passage; longueur: number; children: React.ReactNode }> = ({
  entree,
  sortie,
  longueur,
  children,
}) => {
  const f = useCurrentFrame()
  const { width: W, height: H } = useVideoConfig()
  const arrive = entree !== 'aucun' && f < D
  const part = sortie !== 'aucun' && f >= longueur - D
  const genre = arrive ? entree : part ? sortie : 'aucun'
  const t = arrive ? f / D : part ? (f - (longueur - D)) / D : 1
  const p = VITE(t)
  // Vitesse instantanée (0 → 1), maximale sur la coupe
  const v = Math.min(1, Math.abs(VITE(Math.min(1, t + 0.04)) - VITE(Math.max(0, t - 0.04))) * 3.2)

  const style: React.CSSProperties = {}
  let flou: [number, number] | null = null
  let dessus: React.ReactNode = null

  if (genre === 'fouet' || genre === 'fouet-haut') {
    const axe = genre === 'fouet' ? W : H
    const d = (arrive ? 1 - p : -p) * axe
    style.translate = genre === 'fouet' ? `${d}px 0px` : `0px ${d}px`
    flou = genre === 'fouet' ? [v * W * 0.035, 0.01] : [0.01, v * H * 0.035]
  } else if (genre === 'plongee') {
    // On traverse l'image : la scène fonce vers la caméra, la suivante suit
    const e = arrive ? interpolate(p, [0, 1], [0.35, 1]) : interpolate(p, [0, 1], [1, 3.6])
    style.scale = `${e}`
    style.opacity = arrive ? interpolate(t, [0.38, 0.62], [0, 1], borne) : interpolate(t, [0.5, 0.75], [1, 0], borne)
    style.filter = `blur(${v * W * (arrive ? 0.006 : 0.012)}px)`
  } else if (genre === 'serrure') {
    if (arrive) {
      const g = interpolate(t, [0, 0.45, 1], [0, Math.min(W, H) * 0.2, Math.hypot(W, H) * 1.5], {
        ...borne,
        easing: Easing.bezier(0.5, 0, 0.3, 1),
      })
      const angle = interpolate(t, [0, 0.5], [-Math.PI / 2, 0], { ...borne, easing: Easing.out(Easing.cubic) })
      const pts = serrure(W / 2, H / 2, g, angle)
      style.clipPath = `polygon(${pts.map(([x, y]) => `${x}px ${y}px`).join(',')})`
      dessus = (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <polygon
            points={pts.map((q) => q.join(',')).join(' ')}
            fill="none"
            stroke={C.turquoise}
            strokeWidth={Math.min(W, H) * 0.016}
            strokeLinejoin="round"
            opacity={interpolate(t, [0, 0.1, 0.8, 1], [0, 1, 1, 0])}
            style={{ filter: `drop-shadow(0 0 ${H * 0.02}px ${C.turquoise})` }}
          />
        </svg>
      )
    } else {
      style.scale = `${1 + 0.12 * p}`
      style.filter = `brightness(${1 - 0.45 * p}) blur(${p * 8}px)`
    }
  } else if (genre === 'volets') {
    if (arrive) {
      style.visibility = t >= 0.5 ? 'visible' : 'hidden'
      style.scale = `${interpolate(t, [0.5, 1], [1.16, 1], { ...borne, easing: Easing.out(Easing.cubic) })}`
      dessus = [C.bleu, C.turquoise, C.nuitProfond].map((couleur, i) => {
        const x = interpolate(t, [i * 0.07, 0.86 + i * 0.07], [-190, 190], {
          ...borne,
          easing: Easing.bezier(0.6, 0.05, 0.4, 0.95),
        })
        return (
          <AbsoluteFill
            key={couleur}
            style={{ left: '-25%', width: '150%', background: couleur, transform: `translateX(${x}%) skewX(-16deg)` }}
          />
        )
      })
    } else style.visibility = t < 0.5 ? 'visible' : 'hidden'
  } else if (genre === 'cube') {
    const a = arrive ? 90 * (1 - p) : -90 * p
    style.transform = `perspective(${W * 1.6}px) translateZ(${-W / 2 - Math.sin(Math.PI * p) * W * 0.12}px) rotateY(${a}deg) translateZ(${W / 2}px)`
    style.backfaceVisibility = 'hidden'
    style.visibility = Math.abs(a) > 88 ? 'hidden' : 'visible'
    style.filter = `brightness(${1 - 0.55 * (Math.abs(a) / 90)})`
  } else if (genre === 'secousse') {
    // Coupure de signal : décalages secs, puis éclair turquoise
    const force = arrive ? Math.max(0, 1 - (t - 0.5) * 2.4) : t * 1.6
    const j = (k: string) => (random(`${k}-${f}`) - 0.5) * force
    style.visibility = arrive === t >= 0.5 ? 'visible' : 'hidden'
    style.translate = `${j('x') * W * 0.05}px ${j('y') * H * 0.03}px`
    style.scale = `${1 + Math.abs(j('s')) * 0.14}`
    if (arrive)
      dessus = (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, #ffffff, ${C.turquoise} 45%, transparent 90%)`,
            opacity: interpolate(t, [0.4, 0.5, 0.95], [0, 0.95, 0], borne),
          }}
        />
      )
  }

  const id = `bouge-${genre}-${f}`
  if (flou) style.filter = `url(#${id})`
  return (
    <>
      <AbsoluteFill style={{ overflow: 'hidden', ...style }}>{children}</AbsoluteFill>
      {flou && (
        <svg width={0} height={0} style={{ position: 'absolute' }}>
          <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation={flou.join(' ')} edgeMode="duplicate" />
          </filter>
        </svg>
      )}
      {dessus}
    </>
  )
}

// Fuite de lumière chaude posée sur une coupe
export const Fuite: React.FC<{ coupe: number; teinte?: string }> = ({ coupe, teinte = '#ffb45c' }) => (
  <Sequence from={coupe - 16} durationInFrames={36} name="Fuite de lumière">
    <FuiteInterne teinte={teinte} />
  </Sequence>
)
const FuiteInterne: React.FC<{ teinte: string }> = ({ teinte }) => {
  const f = useCurrentFrame()
  const x = interpolate(f, [0, 36], [-10, 115])
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: 'screen',
        opacity: interpolate(f, [0, 14, 36], [0, 0.75, 0]),
        background: `radial-gradient(ellipse 45% 90% at ${x}% 30%, ${teinte}, transparent 70%), radial-gradient(ellipse 35% 80% at ${x - 30}% 80%, ${C.turquoise}, transparent 70%)`,
      }}
    />
  )
}
