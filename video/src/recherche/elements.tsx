import React from 'react'
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { C, DOUX, POLICE_TEXTE, POLICE_TITRE } from '../theme'

// Éléments de la publicité « La recherche », montage repris de la vidéo
// SGE PME du porteur, aux couleurs de Keyli (docs/MODULES/videos.md).

// Départ et arrivée ralentis : mouvements de caméra
export const CAMERA = Easing.bezier(0.7, 0, 0.2, 1)
export const VIF = '#19cdbb' // turquoise éclairci : lisible sur le fond nuit

export const va = (f: number, a: number, b: number, de: number, vers: number, courbe = DOUX) =>
  interpolate(f, [a, b], [de, vers], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: courbe })

export const useVertical = () => {
  const { width, height } = useVideoConfig()
  return height > width
}
// Choisit la valeur selon le format : large ou vertical
export const useChoix = () => {
  const v = useVertical()
  return <V,>(large: V, haut: V) => (v ? haut : large)
}

export const flotte = (f: number, a = 6, v = 60) => Math.sin(f / v) * a
export const milliers = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0')
export const abs = (x: number, y: number, plus?: React.CSSProperties): React.CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  ...plus,
})

export const Fond: React.FC = () => {
  const f = useCurrentFrame()
  const x = Math.sin(f / 140) * 12
  const y = Math.cos(f / 170) * 10
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(60% 70% at ${28 + x}% ${24 + y}%, #0046b8cc 0%, transparent 70%), radial-gradient(50% 60% at ${84 - x}% ${86 - y}%, #00a89880 0%, transparent 70%), linear-gradient(140deg, ${C.nuit}, ${C.nuitProfond} 65%)`,
      }}
    >
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile('grain.png')})` }} />
    </AbsoluteFill>
  )
}

export type Passage = 'fondu' | 'zoom' | 'retourne' | 'fouet' | 'leve'

// Durée d'un passage ; ces images sont partagées par les deux scènes voisines
export const T = 18

export const Scene: React.FC<{ duree: number; entree: Passage; sortie: Passage; children: React.ReactNode }> = ({
  duree,
  entree,
  sortie,
  children,
}) => {
  const f = useCurrentFrame()
  const p = va(f, 0, T, 0, 1, CAMERA)
  const q = va(f, duree - T, duree, 0, 1, CAMERA)
  const cloche = (t: number) => Math.sin(Math.PI * t)
  let transform: string | undefined
  let opacity = 1
  let flou = 0
  if (p < 1) {
    if (entree === 'zoom') [transform, opacity, flou] = [`scale(${0.5 + p / 2})`, p, (1 - p) * 10]
    if (entree === 'fouet') [transform, flou] = [`translateX(${(1 - p) * 105}%)`, cloche(p) * 14]
    if (entree === 'retourne') {
      transform = `perspective(2600px) rotateY(${Math.min(1, 2 - p * 2) * 90}deg)`
      opacity = p > 0.5 ? 1 : 0
    }
    if (entree === 'leve') [transform, flou] = [`translateY(${(1 - p) * 105}%)`, cloche(p) * 10]
    if (entree === 'fondu') opacity = p
  }
  if (q > 0) {
    if (sortie === 'zoom') [transform, opacity, flou] = [`scale(${1 + q * q * 3})`, 1 - q, q * 12]
    if (sortie === 'fouet') [transform, flou] = [`translateX(${-q * 105}%)`, cloche(q) * 14]
    if (sortie === 'retourne') {
      transform = `perspective(2600px) rotateY(${-Math.min(1, q * 2) * 90}deg)`
      opacity = q < 0.5 ? 1 : 0
    }
    if (sortie === 'leve') [transform, opacity, flou] = [`scale(${1 - q * 0.25}) translateY(${-q * 30}%)`, 1 - q, q * 8]
    if (sortie === 'fondu') opacity = 1 - q
  }
  return <AbsoluteFill style={{ transform, opacity, filter: flou > 0.3 ? `blur(${flou}px)` : undefined }}>{children}</AbsoluteFill>
}

// Balayage de lumière placé sur une coupe
export const Eclat: React.FC = () => {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          top: '-30%',
          bottom: '-30%',
          width: '55%',
          left: `${va(f, 0, 26, -70, 120, Easing.inOut(Easing.quad))}%`,
          transform: 'rotate(14deg)',
          background: 'linear-gradient(90deg, transparent, #9ff3ea99 45%, #fff 50%, #9ff3ea99 55%, transparent)',
          opacity: 0.85,
        }}
      />
    </AbsoluteFill>
  )
}

// Titre dont les mots montent un par un derrière un masque
export const Titre: React.FC<{
  lignes: string[]
  de?: number
  a?: number
  taille: number
  couleur?: string
  // Rang de la ligne mise en couleur
  accent?: number
  aligne?: 'left' | 'center'
  police?: string
  poids?: number
  style?: React.CSSProperties
}> = ({ lignes, de = 0, a = 1e9, taille, couleur = '#fff', accent, aligne = 'left', police = POLICE_TITRE, poids = 700, style }) => {
  const f = useCurrentFrame()
  if (f < de || f >= a) return null
  const sort = va(f, a - 10, a, 0, 1, Easing.in(Easing.cubic))
  let n = 0
  return (
    <div
      style={{
        fontFamily: police,
        fontWeight: poids,
        fontSize: taille,
        lineHeight: 1.12,
        letterSpacing: '-0.015em',
        color: couleur,
        textAlign: aligne,
        opacity: 1 - sort,
        transform: `translateY(${-sort * 24}px)`,
        ...style,
      }}
    >
      {lignes.map((ligne, i) => (
        <div key={i} style={{ whiteSpace: 'nowrap', color: i === accent ? VIF : undefined }}>
          {ligne.split(' ').map((mot, j, mots) => {
            const p = va(f, de + n * 3, de + n++ * 3 + 20, 0, 1)
            return (
              <span
                key={j}
                style={{
                  display: 'inline-block',
                  overflow: 'hidden',
                  padding: '0.06em 0.04em 0.2em',
                  margin: '-0.06em -0.04em -0.2em',
                  marginRight: j < mots.length - 1 ? '0.2em' : '-0.04em',
                  verticalAlign: 'top',
                }}
              >
                <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 125}%) rotate(${(1 - p) * 5}deg)` }}>{mot}</span>
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// Finesse du dessin intérieur : les captures d'ordinateur font 8/3 de la page
const K = 8 / 3

// Vue de la caméra : image, centre x, centre y, largeur vue (en pixels de la page)
export type Vue = [image: number, x: number, y: number, largeur: number]

// Fenêtre sur une capture, avec caméra. Les enfants (curseur, contour) se
// placent aussi en pixels de la page.
export const Fenetre: React.FC<{
  image: string
  vues: Vue[]
  l: number
  h: number
  page?: [number, number]
  // Captures suivantes, en fondu
  suite?: [image: string, de: number][]
  style?: React.CSSProperties
  children?: React.ReactNode
}> = ({ image, vues, l, h, page: [pl, ph] = [1440, 900], suite = [], style, children }) => {
  const f = useCurrentFrame()
  const apres = vues.findIndex((v) => f < v[0])
  const i = apres === -1 ? vues.length : apres
  const A = vues[Math.max(0, i - 1)]
  const B = vues[Math.min(vues.length - 1, i)]
  const t = A === B ? 0 : va(f, A[0], B[0], 0, 1, CAMERA)
  const max = Math.min(pl, (ph * l) / h)
  const wa = Math.min(A[3], max)
  const wb = Math.min(B[3], max)
  const w = wa * Math.pow(wb / wa, t)
  const s = l / w
  const hv = h / s
  const cx = Math.max(w / 2, Math.min(pl - w / 2, A[1] + (B[1] - A[1]) * t))
  const cy = Math.max(hv / 2, Math.min(ph - hv / 2, A[2] + (B[2] - A[2]) * t))
  return (
    <div style={{ width: l, height: h, position: 'relative', borderRadius: 24, boxShadow: '0 50px 110px rgba(0,0,0,.5)', ...style }}>
      {/* opacity : sans elle, les bords découpés sont en escalier en perspective */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: 24, overflow: 'hidden', background: C.fond, opacity: 0.999 }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: pl * K,
            height: ph * K,
            transformOrigin: '0 0',
            transform: `translate(${-(cx - w / 2) * s}px, ${-(cy - hv / 2) * s}px) scale(${s / K})`,
          }}
        >
          <Img src={staticFile(`captures/hd/${image}.png`)} style={{ width: '100%', height: '100%', display: 'block' }} />
          {suite.map(
            ([nom, de]) =>
              f >= de && (
                <Img
                  key={nom}
                  src={staticFile(`captures/hd/${nom}.png`)}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: va(f, de, de + 10, 0, 1) }}
                />
              ),
          )}
          {children}
        </div>
      </div>
      <div style={{ position: 'absolute', inset: -2, borderRadius: 26, border: '4px solid #e8eef7' }} />
    </div>
  )
}

// Contour qui se referme sur une zone de la page
export const Contour: React.FC<{ x: number; y: number; l: number; h: number; de: number; a?: number; r?: number; k?: number }> = ({
  x,
  y,
  l,
  h,
  de,
  a = 1e9,
  r = 12,
  k = K,
}) => {
  const f = useCurrentFrame()
  if (f < de || f > a) return null
  const p = va(f, de, de + 16, 0, 1)
  const g = (1 - p) * 40 + 6
  return (
    <div
      style={{
        position: 'absolute',
        left: (x - g) * k,
        top: (y - g) * k,
        width: (l + 2 * g) * k,
        height: (h + 2 * g) * k,
        borderRadius: r * k,
        boxShadow: `0 0 0 ${3 * k}px ${C.turquoise}, 0 0 ${26 * k}px ${C.turquoise}99`,
        opacity: p * (1 - va(f, a - 8, a, 0, 1)),
      }}
    />
  )
}

// Curseur : points de passage [image, x, y] et images où il clique
export const Curseur: React.FC<{ trajet: [number, number, number][]; clics: number[] }> = ({ trajet, clics }) => {
  const f = useCurrentFrame()
  if (f < trajet[0][0]) return null
  let [, x, y] = trajet[0]
  for (let i = 1; i < trajet.length; i++) {
    const t = va(f, trajet[i][0] - 34, trajet[i][0], 0, 1, CAMERA)
    x += (trajet[i][1] - x) * t
    y += (trajet[i][2] - y) * t - Math.sin(Math.PI * t) * 24
  }
  const enfonce = clics.some((c) => f >= c - 3 && f < c + 5)
  return (
    <>
      {clics.map((clic) => {
        const c = va(f, clic, clic + 20, 0, 1)
        return (
          f >= clic &&
          c < 1 && (
            <div
              key={clic}
              style={{
                position: 'absolute',
                left: (x - 40 * c) * K,
                top: (y - 40 * c) * K,
                width: 80 * c * K,
                height: 80 * c * K,
                borderRadius: '50%',
                border: `${3 * K}px solid ${C.turquoise}`,
                opacity: 1 - c,
              }}
            />
          )
        )
      })}
      <svg
        viewBox="0 0 24 24"
        style={{
          position: 'absolute',
          left: x * K,
          top: y * K,
          width: 28 * K,
          height: 28 * K,
          transform: `scale(${enfonce ? 0.86 : 1})`,
          transformOrigin: '0 0',
          opacity: va(f, trajet[0][0], trajet[0][0] + 8, 0, 1),
          filter: `drop-shadow(0 ${3 * K}px ${4 * K}px rgba(0,0,0,.4))`,
        }}
      >
        <path
          d="M2 1.5 L2 19 L6.7 14.8 L9.8 21.8 L13 20.4 L9.9 13.6 L16.2 13.2 Z"
          fill={C.nuit}
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </>
  )
}

// Téléphone : captures 390 × 844 qui s'enchaînent, enfants en pixels de la page
export const Mobile: React.FC<{ l: number; images: [image: string, de: number][]; children?: React.ReactNode }> = ({ l, images, children }) => {
  const f = useCurrentFrame()
  const h = l * (844 / 390)
  const b = l * 0.03
  return (
    <div style={{ width: l + 2 * b, height: h + 2 * b, position: 'relative', borderRadius: l * 0.13, background: '#0d111b', boxShadow: '0 60px 120px rgba(0,0,0,.55)' }}>
      <div style={{ position: 'absolute', left: b, top: b, width: l, height: h, borderRadius: l * 0.1, overflow: 'hidden', background: '#fff', opacity: 0.999 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 390, height: 844, transformOrigin: '0 0', transform: `scale(${l / 390})` }}>
          {images.map(
            ([nom, de], i) =>
              f >= de && (
                <Img
                  key={nom}
                  src={staticFile(`captures/hd/${nom}.png`)}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: i ? va(f, de, de + 10, 0, 1) : 1 }}
                />
              ),
          )}
          {children}
        </div>
      </div>
      <div style={{ position: 'absolute', inset: b * 0.5, border: `${b * 0.5 + 3}px solid #0d111b`, borderRadius: l * 0.1 + b * 0.5, boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', inset: 0, border: '2px solid #ffffff38', borderRadius: l * 0.13, boxSizing: 'border-box' }} />
    </div>
  )
}

export const Mention: React.FC = () => {
  const F = useChoix()
  return (
    <div
      style={{
        position: 'absolute',
        right: 48,
        bottom: F(32, 60),
        fontFamily: POLICE_TEXTE,
        fontSize: F(20, 24),
        fontWeight: 600,
        color: '#ffffffd0',
        background: '#10141fb8',
        borderRadius: 99,
        padding: '8px 20px',
      }}
    >
      Annonces d’exemple
    </div>
  )
}
