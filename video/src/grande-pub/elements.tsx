import React from 'react'
import { AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { C, DOUX, POLICE_TEXTE, POLICE_TITRE, prog, useFormat } from '../theme'

export const hd = (nom: string) => staticFile(`captures/hd/${nom}.png`)

// Décor : dégradé profond, halos qui dérivent, motif de toits du site
export const Decor: React.FC<{ clair?: boolean; graine?: number }> = ({ clair, graine = 0 }) => {
  const f = useCurrentFrame()
  const { u } = useFormat()
  const a = (f / 90 + graine) * 1.1
  const m = 130 * u
  const trait = clair ? 'rgba(0,70,184,0.07)' : 'rgba(0,168,152,0.13)'
  return (
    <AbsoluteFill style={{ background: clair ? '#f4f7fb' : C.nuitProfond, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: clair
            ? `radial-gradient(circle at ${70 + 12 * Math.sin(a)}% ${25 + 10 * Math.cos(a)}%, rgba(0,168,152,0.22), transparent 45%), radial-gradient(circle at ${20 + 10 * Math.cos(a)}% ${85 + 6 * Math.sin(a)}%, rgba(0,70,184,0.16), transparent 45%)`
            : `radial-gradient(circle at ${76 + 12 * Math.sin(a)}% ${22 + 12 * Math.cos(a)}%, rgba(0,168,152,0.42), transparent 48%), radial-gradient(circle at ${16 + 10 * Math.cos(a)}% ${88 + 8 * Math.sin(a)}%, rgba(0,70,184,0.55), transparent 50%)`,
        }}
      />
      <svg width="100%" height="110%" style={{ position: 'absolute', top: -((f * 0.5 * u) % m) }}>
        <defs>
          <pattern id={`toits-${graine}`} width={m} height={m} patternUnits="userSpaceOnUse">
            <path
              d={`M ${m * 0.08} ${m * 0.34} L ${m * 0.29} ${m * 0.14} L ${m * 0.5} ${m * 0.34} M ${m * 0.58} ${m * 0.84} L ${m * 0.79} ${m * 0.64} L ${m} ${m * 0.84}`}
              fill="none"
              stroke={trait}
              strokeWidth={2.4 * u}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#toits-${graine})`} />
      </svg>
    </AbsoluteFill>
  )
}

// Poussières de lumière en profondeur
export const Poussieres: React.FC<{ nombre?: number }> = ({ nombre = 26 }) => {
  const f = useCurrentFrame()
  const { width: W, height: H, u } = useFormat()
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: nombre }, (_, i) => {
        const z = random(`z${i}`)
        const x = (random(`x${i}`) * W + f * (0.3 + z) * u) % W
        const y = (((random(`y${i}`) * H - f * (0.5 + z * 1.4) * u) % H) + H) % H
        const d = (3 + z * 9) * u
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: d,
              height: d,
              borderRadius: '50%',
              background: i % 3 ? C.turquoise : '#fff',
              opacity: 0.12 + 0.3 * z * (0.6 + 0.4 * Math.sin(f / 14 + i)),
              filter: `blur(${(1 - z) * 3 * u}px)`,
            }}
          />
        )
      })}
    </AbsoluteFill>
  )
}

// Titre révélé mot à mot, avec le bulbe numéroté du guide du site
export const Titre: React.FC<{
  numero?: number
  titre: string
  accent?: string
  texte?: string
  clair?: boolean
  debut?: number
  style?: React.CSSProperties
  taille?: number
}> = ({ numero, titre, accent, texte, clair, debut = 4, style, taille }) => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const mots = [
    ...titre.split(' ').map((m) => ({ m, vif: false })),
    ...(accent ? accent.split(' ').map((m) => ({ m, vif: true })) : []),
  ]
  const b = spring({ frame: f - debut, fps, config: { damping: 11, stiffness: 170 } })
  const onde = ((f - debut) % 40) / 40
  return (
    <div style={{ color: clair ? C.nuit : C.blanc, fontFamily: POLICE_TEXTE, ...style }}>
      {numero && (
        <div style={{ position: 'relative', width: 92 * u, height: 92 * u, marginBottom: 26 * u, scale: `${b}`, rotate: `${(1 - b) * -140}deg` }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background: C.turquoise,
              scale: `${1 + onde * 1.1}`,
              opacity: f > debut ? 0.5 * (1 - onde) : 0,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background: C.turquoise,
              color: C.nuit,
              fontSize: 50 * u,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {numero}
          </div>
        </div>
      )}
      <div
        style={{
          fontFamily: POLICE_TITRE,
          fontWeight: 700,
          fontSize: (taille ?? (portrait ? 92 : 84)) * u,
          lineHeight: 1.08,
          letterSpacing: -1 * u,
          textWrap: 'balance',
        }}
      >
        {mots.map(({ m, vif }, i) => {
          const p = prog(f, debut + 3 + i * 2.5, 20)
          return (
            <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.16em', marginBottom: '-0.16em' }}>
              <span
                style={{
                  display: 'inline-block',
                  translate: `0 ${(1 - p) * 110}%`,
                  rotate: `${(1 - p) * 7}deg`,
                  transformOrigin: 'left bottom',
                  color: vif ? C.turquoise : undefined,
                  whiteSpace: 'pre',
                }}
              >
                {m}
                {i < mots.length - 1 ? ' ' : ''}
              </span>
            </span>
          )
        })}
      </div>
      {texte && (
        <div
          style={{
            marginTop: 26 * u,
            fontSize: (portrait ? 46 : 38) * u,
            lineHeight: 1.35,
            opacity: 0.86 * prog(f, debut + 20, 20),
            translate: `0 ${(1 - prog(f, debut + 20, 20)) * 26 * u}px`,
          }}
        >
          {texte}
        </div>
      )}
    </div>
  )
}

// Liseré posé sur la découpe de l'écran : en perspective, le navigateur ne
// lisse pas une découpe (escalier), alors qu'il lisse une bordure dessinée
const Lisere: React.FC<{ bord: number; rayon: number }> = ({ bord, rayon }) => (
  <div
    style={{
      position: 'absolute',
      inset: bord * 0.55,
      border: `${bord * 0.45 + 3}px solid #0d111b`,
      borderRadius: rayon + bord * 0.45,
      boxSizing: 'border-box',
    }}
  />
)

// Écran d'ordinateur : capture réelle, cadre fin, reflet qui passe
export const Ordinateur: React.FC<{
  image: string
  largeur: number
  zoom?: number
  // Point visé, en fraction de l'image
  vise?: [number, number]
  style?: React.CSSProperties
  children?: React.ReactNode
}> = ({ image, largeur, zoom = 1, vise = [0.5, 0.5], style, children }) => {
  const f = useCurrentFrame()
  const h = largeur * 0.625
  const b = largeur * 0.011
  // Le point visé vient au centre, sans jamais découvrir le bord de l'image
  const borneXY = (v: number) => Math.min(Math.max(0.5 - v * zoom, 1 - zoom), 0)
  const dx = borneXY(vise[0]) * largeur
  const dy = borneXY(vise[1]) * h
  return (
    <div
      style={{
        position: 'relative',
        width: largeur + 2 * b,
        height: h + 2 * b,
        padding: b,
        borderRadius: largeur * 0.022,
        background: 'linear-gradient(160deg, #39435a, #0b0e16 40%, #1c2436)',
        boxShadow: `0 ${largeur * 0.05}px ${largeur * 0.1}px -${largeur * 0.03}px rgba(5,8,16,0.75), 0 0 0 1px rgba(255,255,255,0.12)`,
        opacity: 0.999, // surface à part : bords inclinés lissés
        ...style,
      }}
    >
      <div style={{ position: 'relative', width: largeur, height: h, borderRadius: largeur * 0.013, overflow: 'hidden', background: '#fff' }}>
        <Img
          src={hd(image)}
          style={{ position: 'absolute', left: dx, top: dy, width: largeur * zoom, height: h * zoom }}
        />
        {children}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(112deg, transparent ${f * 1.6 - 40}%, rgba(255,255,255,0.22) ${f * 1.6 - 24}%, transparent ${f * 1.6 - 8}%)`,
          }}
        />
      </div>
      <Lisere bord={b} rayon={largeur * 0.013} />
    </div>
  )
}

// Téléphone : une ou plusieurs captures qui s'enchaînent
export const Telephone: React.FC<{
  images?: { src: string; de: number }[]
  largeur: number
  style?: React.CSSProperties
  children?: React.ReactNode
}> = ({ images = [], largeur: l, style, children }) => {
  const f = useCurrentFrame()
  const b = l * 0.028
  const barre = l * 0.115
  const h = l * 2.08
  return (
    <div
      style={{
        position: 'relative',
        width: l + 2 * b,
        height: h + 2 * b,
        padding: b,
        borderRadius: l * 0.165,
        background: 'linear-gradient(150deg, #56617c, #0b0e16 35%, #0b0e16 65%, #3d475f)',
        boxShadow: `0 ${l * 0.14}px ${l * 0.28}px -${l * 0.08}px rgba(5,8,16,0.8), 0 0 0 1px rgba(255,255,255,0.14)`,
        opacity: 0.999, // surface à part : bords inclinés lissés
        ...style,
      }}
    >
      <div style={{ position: 'relative', width: l, height: h, borderRadius: l * 0.14, overflow: 'hidden', background: '#fff' }}>
        {images.map(({ src, de }, i) => {
          const p = i === 0 ? 1 : prog(f, de, 16)
          return (
            <Img
              key={src}
              src={hd(src)}
              style={{ position: 'absolute', left: 0, top: barre, width: l, height: l * (844 / 390), translate: `${(1 - p) * 100}% 0` }}
            />
          )
        })}
        {children}
        {/* Barre d'état et îlot */}
        <div
          style={{
            position: 'absolute',
            inset: `0 0 auto 0`,
            height: barre,
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: `0 ${l * 0.075}px`,
            fontFamily: POLICE_TEXTE,
            fontWeight: 700,
            fontSize: l * 0.04,
            color: C.nuit,
          }}
        >
          <span>9:41</span>
          <span style={{ width: l * 0.27, height: l * 0.072, borderRadius: l, background: '#0b0e16' }} />
          <span style={{ display: 'flex', gap: l * 0.008, alignItems: 'flex-end' }}>
            {[0.4, 0.6, 0.8, 1].map((k) => (
              <i key={k} style={{ width: l * 0.011, height: l * 0.032 * k, background: C.nuit, borderRadius: 2 }} />
            ))}
          </span>
        </div>
      </div>
      <Lisere bord={b} rayon={l * 0.14} />
    </div>
  )
}

// Morceau d'une capture (carte d'annonce, plan…), en fractions de l'image
export const Morceau: React.FC<{
  image: string
  zone: [x: number, y: number, l: number, h: number]
  largeur: number
  ratio?: number // largeur / hauteur de la capture entière
  hauteur?: number
  style?: React.CSSProperties
  children?: React.ReactNode
}> = ({ image, zone: [x, y, l, h], largeur, ratio = 1.6, hauteur, style, children }) => {
  const W = largeur / l
  const H = W / ratio
  return (
    <div style={{ position: 'relative', width: largeur, height: hauteur ?? H * h, overflow: 'hidden', ...style }}>
      <Img src={hd(image)} style={{ position: 'absolute', left: -x * W, top: -y * H, width: W, height: H, maxWidth: 'none' }} />
      {children}
    </div>
  )
}

// Doigt qui touche l'écran
export const Toucher: React.FC<{ x: number; y: number; quand: number; taille: number }> = ({ x, y, quand, taille }) => {
  const f = useCurrentFrame()
  const vient = prog(f, quand - 16, 16)
  const onde = prog(f, quand, 18)
  if (f < quand - 16 || f > quand + 20) return null
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <div
        style={{
          position: 'absolute',
          width: taille,
          height: taille,
          margin: -taille / 2,
          borderRadius: '50%',
          background: 'rgba(0,70,184,0.35)',
          border: `${taille * 0.06}px solid #fff`,
          opacity: vient * (1 - prog(f, quand + 6, 14)),
          translate: `${(1 - vient) * taille}px ${(1 - vient) * taille * 1.6}px`,
          scale: `${f < quand ? 1 : 0.8}`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: taille,
          height: taille,
          margin: -taille / 2,
          borderRadius: '50%',
          border: `${taille * 0.07}px solid ${C.turquoise}`,
          scale: `${0.6 + onde * 1.8}`,
          opacity: f >= quand ? 1 - onde : 0,
        }}
      />
    </div>
  )
}

export const entre = (f: number, de: number, a: number, x: number, y: number) =>
  interpolate(f, [de, a], [x, y], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: DOUX })
