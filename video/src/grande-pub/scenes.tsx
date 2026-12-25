import React from 'react'
import { AbsoluteFill, Easing, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { C, POLICE_TEXTE, POLICE_TITRE, prog, useFormat } from '../theme'
import { Decor, Morceau, Ordinateur, Poussieres, Telephone, Titre, Toucher, entre } from './elements'
import reperes from './reperes.json'

// Mise en page commune : texte à gauche et image à droite (paysage), texte
// en haut et image dessous (portrait)
const Partage: React.FC<{ titre: React.ReactNode; children: React.ReactNode }> = ({ titre, children }) => {
  const { portrait, u } = useFormat()
  return (
    <>
      <AbsoluteFill>{children}</AbsoluteFill>
      <div
        style={
          portrait
            ? { position: 'absolute', left: 80 * u, right: 80 * u, top: 150 * u }
            : { position: 'absolute', left: 120 * u, top: 0, bottom: 0, width: 680 * u, display: 'flex', alignItems: 'center' }
        }
      >
        {titre}
      </div>
    </>
  )
}

// 0. L'ancien monde : trois coups frappés, un par désagrément
const OUVERTURE = ['Fausses annonces.', 'Visites payées pour rien.', 'Des semaines perdues.']
export const Ouverture: React.FC = () => {
  const f = useCurrentFrame()
  const { portrait, u } = useFormat()
  const [a, b, c] = reperes.frappes
  const temps = [a, b, c, reperes.depart + 20]
  const i = temps.findIndex((_, k) => f >= temps[k] && f < temps[k + 1])
  const base: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    padding: `0 ${90 * u}px`,
    fontFamily: POLICE_TITRE,
    fontWeight: 700,
    color: C.blanc,
    lineHeight: 1.05,
  }
  return (
    <AbsoluteFill style={{ background: '#080a11' }}>
      <AbsoluteFill
        style={{ background: `radial-gradient(circle at 50% 50%, rgba(229,72,77,${i >= 0 ? 0.26 : 0.05}), transparent 60%)` }}
      />
      {i < 0 && (
        <div style={{ ...base, fontSize: (portrait ? 84 : 88) * u }}>
          <span
            style={{
              opacity: Math.min(prog(f, 2, 16), 1 - prog(f, a - 5, 5)),
              letterSpacing: `${interpolate(f, [0, a], [0.06, 0])}em`,
              scale: `${interpolate(f, [0, a], [0.94, 1.03])}`,
            }}
          >
            Chercher un logement{portrait ? <br /> : ' '}en Côte d’Ivoire…
          </span>
        </div>
      )}
      {i >= 0 &&
        (() => {
          const l = f - temps[i]
          const e = interpolate(l, [0, 6, 45], [2.3, 1, 1.07], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) })
          const tremble = Math.max(0, 1 - l / 10)
          const dx = (random(`dx${f}`) - 0.5) * 34 * u * tremble
          const dy = (random(`dy${f}`) - 0.5) * 34 * u * tremble
          const ecart = (10 * tremble + 1.5) * u
          const mot = (couleur: string, x: number, fusion?: 'screen') => (
            <div
              style={{
                ...base,
                fontSize: (portrait ? 128 : 150) * u,
                color: couleur,
                translate: `${dx + x}px ${dy}px`,
                scale: `${e}`,
                mixBlendMode: fusion,
                filter: `blur(${Math.max(0, 5 - l) * 2.4 * u}px)`,
              }}
            >
              {OUVERTURE[i]}
            </div>
          )
          return (
            <>
              {/* Séparation des couleurs, comme un signal qui décroche */}
              {mot('#ff2b45', -ecart, 'screen')}
              {mot('#00d9ff', ecart, 'screen')}
              {mot('#ffffff', 0)}
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: `calc(50% + ${(portrait ? 230 : 130) * u}px)`,
                  width: 420 * u * prog(f, temps[i] + 6, 12),
                  height: 8 * u,
                  marginLeft: -210 * u,
                  background: C.rouge,
                }}
              />
            </>
          )
        })()}
      {/* Bandes de cinéma qui se resserrent */}
      {[0, 1].map((k) => (
        <div
          key={k}
          style={{ position: 'absolute', left: 0, right: 0, [k ? 'bottom' : 'top']: 0, height: entre(f, 0, 170, 0, (portrait ? 190 : 105) * u), background: '#000' }}
        />
      ))}
    </AbsoluteFill>
  )
}

// 1. Révélation du logo officiel (fichier source, jamais redessiné)
export const Revelation: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const s = spring({ frame: f - 1, fps, config: { damping: 13, stiffness: 120 } })
  return (
    <AbsoluteFill>
      <Decor clair />
      {/* Rayons qui tournent derrière le logo */}
      <AbsoluteFill
        style={{
          background: `repeating-conic-gradient(from ${f * 0.5}deg at 50% 45%, rgba(0,168,152,0.10) 0deg 7deg, transparent 7deg 20deg)`,
          maskImage: 'radial-gradient(circle at 50% 45%, #000 0%, transparent 55%)',
          opacity: prog(f, 4, 30),
        }}
      />
      {[0, 1, 2].map((i) => {
        const p = prog(f, i * 6, 50)
        const d = (300 + 1500 * p) * u
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: '50%',
              top: '45%',
              width: d,
              height: d,
              margin: -d / 2,
              borderRadius: '50%',
              border: `${(1 - p) * 26 * u + 1}px solid ${i % 2 ? C.bleu : C.turquoise}`,
              opacity: (1 - p) * 0.8,
            }}
          />
        )
      })}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', scale: `${interpolate(f, [0, 130], [1, 1.07])}` }}>
        <Img
          src={staticFile('keyli-logo-960.png')}
          style={{ width: (portrait ? 760 : 700) * u, opacity: Math.min(1, s * 1.5), scale: `${0.55 + 0.45 * s}`, filter: `blur(${Math.max(0, 1 - s) * 16 * u}px)` }}
        />
        <Titre
          titre="Le logement de confiance,"
          accent="vérifié avant vous."
          clair
          debut={26}
          taille={portrait ? 72 : 66}
          style={{ textAlign: 'center', padding: `0 ${70 * u}px`, marginTop: 6 * u }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// 2. Une seule plateforme, sur tous les écrans
export const Plateforme: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const s = spring({ frame: f - 2, fps, config: { damping: 18, stiffness: 70 } })
  const t = spring({ frame: f - 20, fps, config: { damping: 16, stiffness: 80 } })
  const l = (portrait ? 1060 : 1010) * u
  return (
    <AbsoluteFill>
      <Decor graine={1} />
      <Poussieres />
      <Partage titre={<Titre titre="Louer, acheter, séjourner :" accent="un seul endroit." texte="Partout en Côte d’Ivoire, sur ordinateur et sur téléphone." />}>
        <div style={{ position: 'absolute', left: portrait ? -20 * u : 880 * u, top: portrait ? 800 * u : 210 * u, perspective: 2400 * u }}>
          <div
            style={{
              transform: `translateY(${(1 - s) * 500 * u + Math.sin(f / 26) * 8 * u}px) rotateX(${8 + (1 - s) * 40}deg) rotateY(${interpolate(f, [0, 150], [-24, -13])}deg) rotateZ(${2 * s}deg)`,
              transformStyle: 'preserve-3d',
            }}
          >
            <Ordinateur image="bureau-accueil" largeur={l} />
          </div>
        </div>
        <div style={{ position: 'absolute', left: portrait ? 560 * u : 820 * u, top: portrait ? 1010 * u : 330 * u, perspective: 2000 * u }}>
          <div
            style={{
              transform: `translate(${(1 - t) * -200 * u}px, ${(1 - t) * 800 * u + Math.sin(f / 22 + 1) * 12 * u}px) rotateY(${interpolate(f, [0, 150], [22, 9])}deg) rotateZ(${-4 * t}deg)`,
            }}
          >
            <Telephone largeur={(portrait ? 380 : 325) * u} images={[{ src: 'tel-accueil', de: 0 }, { src: 'tel-recherche', de: 78 }]} />
          </div>
        </div>
      </Partage>
    </AbsoluteFill>
  )
}

// 3. Innovation 1 : l'annonceur est contrôlé. Vraies cartes d'annonces,
// loupe sur la mention, puis badge officiel frappé comme un sceau.
const CARTES = [753, 1266, 1780].map((x) => [x / 2420, 524 / 1512, 478 / 2420, 591 / 1512] as [number, number, number, number])
export const Verification: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const L = (portrait ? 640 : 560) * u
  const frappe = 62
  const s = spring({ frame: f - frappe, fps, config: { damping: 11, stiffness: 190 } })
  const onde = prog(f, frappe + 3, 26)
  const secoue = f >= frappe + 2 ? Math.max(0, 1 - (f - frappe - 2) / 9) : 0
  return (
    <AbsoluteFill style={{ translate: `${(random(`sx${f}`) - 0.5) * 18 * u * secoue}px ${(random(`sy${f}`) - 0.5) * 18 * u * secoue}px` }}>
      <Decor clair graine={2} />
      <Partage
        titre={
          <Titre
            numero={1}
            titre="Des annonceurs"
            accent="contrôlés."
            texte="Pièce d’identité, registre de commerce : Keyli vérifie avant d’accorder le badge."
            clair
          />
        }
      >
        <div style={{ position: 'absolute', left: portrait ? 540 * u : 1330 * u, top: portrait ? 1230 * u : 540 * u, perspective: 2200 * u }}>
          {[2, 1, 0].map((i) => {
            const e = spring({ frame: f - 4 - (2 - i) * 5, fps, config: { damping: 15, stiffness: 90 } })
            const ouvre = prog(f, 26, 40)
            const cote = i === 0 ? 0 : i === 1 ? 1 : -1
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: -L / 2,
                  top: -L * 0.62,
                  // La carte de devant reste à plat : dessinée nette à toute taille
                  transform: i
                    ? `translate3d(${cote * ouvre * L * 0.5}px, ${(1 - e) * 900 * u}px, ${-180 * u}px) rotateY(${cote * ouvre * -26}deg) rotateZ(${(1 - e) * 14 + cote * ouvre * 4}deg)`
                    : `translateY(${(1 - e) * 900 * u}px) rotate(${(1 - e) * 14}deg) scale(${1 + 0.08 * prog(f, 26, 60)})`,
                  opacity: i ? 0.999 : 1, // surface à part : bords inclinés lissés
                }}
              >
                <Morceau
                  image="bureau-recherche"
                  zone={CARTES[i]}
                  largeur={L}
                  style={{ borderRadius: L * 0.026, boxShadow: `0 ${50 * u}px ${90 * u}px -${30 * u}px rgba(16,20,31,0.55)`, filter: i ? `brightness(${1 - 0.18 * ouvre}) blur(${ouvre * 1.6 * u}px)` : undefined }}
                >
                  {i === 0 && (
                    // Contour qui se trace autour de « Vérifié »
                    <div
                      style={{
                        position: 'absolute',
                        left: '71.5%',
                        top: '64%',
                        width: '25.5%',
                        height: '8.6%',
                        boxSizing: 'border-box',
                        borderRadius: L * 0.06,
                        border: `${5 * u}px solid ${C.turquoise}`,
                        background: 'rgba(0,168,152,0.10)',
                        clipPath: `inset(-5% ${(1 - prog(f, 44, 18)) * 105}% -5% -5%)`,
                      }}
                    />
                  )}
                </Morceau>
              </div>
            )
          })}
          {/* Sceau */}
          <div style={{ position: 'absolute', left: L * 0.18, top: -L * 0.86, width: L * 0.5, height: L * 0.5 }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `${10 * u}px solid ${C.or}`, scale: `${1 + onde * 1.3}`, opacity: f > frappe + 2 ? 1 - onde : 0 }} />
            <Img
              src={staticFile('keyli_verified_badge.svg')}
              style={{ width: '100%', height: '100%', scale: `${interpolate(s, [0, 1], [3, 1])}`, rotate: `${interpolate(s, [0, 1], [-40, -8])}deg`, opacity: Math.min(1, s * 3), filter: `drop-shadow(0 ${20 * u}px ${26 * u}px rgba(16,20,31,0.45))` }}
            />
          </div>
        </div>
      </Partage>
    </AbsoluteFill>
  )
}

// 4. Innovation 2 : la carte. Plan réel incliné qui se redresse, puis
// plongée du pays vers Abidjan.
const PLAN: [number, number, number, number] = [754 / 2420, 468 / 1512, 1502 / 2420, 880 / 1512]
export const Carte: React.FC = () => {
  const f = useCurrentFrame()
  const { portrait, u, width: W, height: H } = useFormat()
  const L = (portrait ? 2300 : 1920) * u
  const h = (L * PLAN[3]) / PLAN[2] / 1.6
  // Abidjan sur la carte du pays : 1703, 1168 dans la capture réduite
  const ax = (1703 - 754) / 1502
  const ay = (1185 - 468) / 880
  const pose = prog(f, 0, 50)
  const plonge = interpolate(f, [66, 108], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.7, 0, 0.2, 1) })
  const e = 1 + plonge * 4.2
  const second = interpolate(f, [88, 104], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const ville = interpolate(f, [84, 122, 190], [0.45, 1, 1.06], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) })
  const cx = portrait ? W / 2 : W * 0.62
  const cy = portrait ? H * 0.6 : H / 2
  const ombreTexte = portrait
    ? `linear-gradient(180deg, ${C.nuitProfond} 30%, rgba(16,20,31,0.75) 42%, transparent 56%)`
    : `linear-gradient(90deg, ${C.nuitProfond} 22%, rgba(16,20,31,0.82) 38%, transparent 60%)`
  return (
    <AbsoluteFill style={{ background: '#e9edf6', overflow: 'hidden' }}>
      <AbsoluteFill style={{ perspective: 1700 * u }}>
        <div
          style={{
            position: 'absolute',
            left: cx - L / 2,
            top: cy - h / 2,
            transformOrigin: `${ax * 100}% ${ay * 100}%`,
            transform: `translate(${(0.5 - ax) * L * plonge}px, ${(0.5 - ay) * h * plonge}px) rotateX(${(1 - pose) * 52}deg) rotateZ(${(1 - pose) * -12}deg) scale(${e * (1.12 + 0.14 * (1 - pose))})`,
            opacity: 1 - second,
            filter: `blur(${Math.sin(plonge * Math.PI) * 7 * u}px)`,
          }}
        >
          <Morceau image="bureau-carte" zone={PLAN} largeur={L} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: cx - L / 2,
            top: cy - h / 2,
            transform: `scale(${ville * (portrait ? 1.35 : 1.12)})`,
            opacity: second,
            filter: `blur(${(1 - prog(f, 90, 24)) * 8 * u}px)`,
          }}
        >
          <Morceau image="bureau-carte-abidjan" zone={PLAN} largeur={L} />
        </div>
      </AbsoluteFill>
      {/* Onde de repérage au centre, à l'arrivée sur la ville */}
      {[0, 1, 2].map((i) => {
        const p = prog(f, 106 + i * 10, 40)
        return (
          <div key={i} style={{ position: 'absolute', left: cx, top: cy, width: 900 * u, height: 900 * u, margin: -450 * u, borderRadius: '50%', border: `${6 * u}px solid ${C.turquoise}`, scale: `${p}`, opacity: f > 106 + i * 10 ? (1 - p) * 0.9 : 0 }} />
        )
      })}
      <AbsoluteFill style={{ background: ombreTexte }} />
      <Partage titre={<Titre numero={2} titre="Les prix, directement" accent="sur la carte." texte="Chaque bien est situé. L’adresse exacte, elle, reste protégée." />}>
        {null}
      </Partage>
      <div style={{ position: 'absolute', right: 40 * u, bottom: 34 * u, fontFamily: POLICE_TEXTE, fontSize: 22 * u, fontWeight: 600, color: C.nuit, background: 'rgba(255,255,255,0.85)', padding: `${6 * u}px ${14 * u}px`, borderRadius: 8 * u }}>
        Données cartographiques ©2026 Google
      </div>
    </AbsoluteFill>
  )
}

// 5. Innovation 3 : autour de moi et distance
export const Autour: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const s = spring({ frame: f - 2, fps, config: { damping: 16, stiffness: 80 } })
  const l = (portrait ? 540 : 440) * u
  const cx = portrait ? 540 * u : 1330 * u
  const cy = portrait ? 1270 * u : 540 * u
  return (
    <AbsoluteFill>
      <Decor graine={3} />
      {/* Radar */}
      {[1, 3, 5, 10].map((km, i) => {
        const d = (420 + i * 270) * u * prog(f, 6 + i * 5, 34)
        return (
          <div key={km} style={{ position: 'absolute', left: cx - d / 2, top: cy - d / 2, width: d, height: d, borderRadius: '50%', border: `${3 * u}px solid rgba(0,168,152,${0.75 - i * 0.13})`, background: 'rgba(0,168,152,0.05)' }}>
            <span style={{ position: 'absolute', right: '11%', top: '12%', fontFamily: POLICE_TEXTE, fontWeight: 700, fontSize: 30 * u, color: C.blanc, background: C.nuit, borderRadius: 99, padding: `${4 * u}px ${16 * u}px`, opacity: i > (portrait ? 2 : 1) ? prog(f, 24 + i * 5, 14) : 0 }}>
              {km} km
            </span>
          </div>
        )
      })}
      <div
        style={{
          position: 'absolute',
          left: cx - 900 * u,
          top: cy - 900 * u,
          width: 1800 * u,
          height: 1800 * u,
          borderRadius: '50%',
          background: `conic-gradient(from ${f * 4}deg, transparent 0deg 290deg, rgba(0,168,152,0.45) 360deg)`,
          maskImage: 'radial-gradient(circle, #000 0%, transparent 70%)',
        }}
      />
      <Partage titre={<Titre numero={3} titre="Les biens" accent="autour de vous." texte="De 1 à 10 km, avec la distance affichée. Votre position n’est jamais enregistrée." />}>
        <div style={{ position: 'absolute', left: cx - l / 2, top: cy - l * 1.04, perspective: 2000 * u }}>
          <div style={{ transform: `translateY(${(1 - s) * 1200 * u + Math.sin(f / 24) * 9 * u}px) rotateY(${interpolate(f, [0, 150], [-26, 14])}deg) rotateX(${(1 - s) * 30}deg)` }}>
            <Telephone largeur={l} images={[{ src: 'tel-autour', de: 0 }, { src: 'tel-distance', de: 74 }]}>
              <Toucher x={l * 0.24} y={l * 0.36} quand={30} taille={l * 0.15} />
              {/* La distance, soulignée */}
              <div
                style={{
                  position: 'absolute',
                  left: l * 0.03,
                  top: l * (0.115 + (344 / 312) - 0.045),
                  width: l * 0.76 * prog(f, 100, 16),
                  height: l * 0.09,
                  borderRadius: l * 0.04,
                  border: `${5 * u}px solid ${C.turquoise}`,
                  background: 'rgba(0,168,152,0.14)',
                  opacity: f > 100 ? 1 : 0,
                }}
              />
            </Telephone>
          </div>
        </div>
      </Partage>
    </AbsoluteFill>
  )
}

// 6. Innovation 4 : séjours, dates libres en direct
export const Sejours: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const s = spring({ frame: f - 2, fps, config: { damping: 18, stiffness: 70 } })
  const l = 1080 * u
  const zoom = interpolate(f, [52, 100, 180], [1, 2.05, 2.15], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.6, 0, 0.2, 1) })
  const p = prog(f, 52, 48)
  return (
    <AbsoluteFill>
      <Decor clair graine={4} />
      <Partage titre={<Titre numero={4} titre="Hôtels et résidences :" accent="les dates libres, en direct." texte="Choisissez vos dates, envoyez votre demande : l’hôte confirme." clair />}>
        {portrait ? (
          // En vertical, le téléphone : prix et dates y restent lisibles
          <div style={{ position: 'absolute', left: 280 * u, top: 785 * u, perspective: 2000 * u }}>
            <div style={{ transform: `translateY(${(1 - s) * 1100 * u + Math.sin(f / 25) * 8 * u}px) rotateY(${interpolate(f, [0, 180], [22, -10])}deg)` }}>
              <Telephone largeur={520 * u} images={[{ src: 'tel-hotel', de: 0 }, { src: 'tel-chambres', de: 60 }]}>
                <Toucher x={260 * u} y={835 * u} quand={105} taille={80 * u} />
              </Telephone>
            </div>
          </div>
        ) : (
          <div style={{ position: 'absolute', left: 790 * u, top: 190 * u, perspective: 2200 * u }}>
            <div style={{ transform: `translateX(${(1 - s) * 900 * u}px) rotateY(${interpolate(p, [0, 1], [-20, -4])}deg) rotateX(${interpolate(p, [0, 1], [8, 2])}deg) translateY(${Math.sin(f / 25) * 7 * u}px)` }}>
              <Ordinateur image="bureau-hotel-dates" largeur={l} zoom={zoom} vise={[0.5 + 0.31 * p, 0.5 + 0.16 * p]} />
            </div>
          </div>
        )}
      </Partage>
    </AbsoluteFill>
  )
}

// 7. Innovation 5 : écrire et appeler sans échanger son numéro. Écran
// recréé (la messagerie demande un compte : aucun échange réel n'est montré).
const MESSAGES = [
  { moi: true, t: 'Bonjour, le logement est-il encore libre ?', de: 10 },
  { moi: false, t: 'Oui ! Une visite samedi ?', de: 30 },
  { moi: true, t: 'Parfait, samedi à 10 h.', de: 50 },
]
export const Contact: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const s = spring({ frame: f - 1, fps, config: { damping: 16, stiffness: 85 } })
  const l = (portrait ? 540 : 440) * u
  const cx = portrait ? 540 * u : 1330 * u
  const cy = portrait ? 1270 * u : 540 * u
  const appel = prog(f, 82, 18)
  const minute = Math.max(0, Math.floor((f - 104) / 10))
  const barre = l * 0.115
  return (
    <AbsoluteFill>
      <Decor graine={5} />
      <Poussieres nombre={18} />
      <Partage titre={<Titre numero={5} titre="Écrivez. Appelez." accent="Sans donner votre numéro." texte="Messages, visites et appels audio : tout se passe dans Keyli." />}>
        <div style={{ position: 'absolute', left: cx - l / 2, top: cy - l * 1.04, perspective: 2000 * u }}>
          <div style={{ transform: `translateY(${(1 - s) * 1100 * u + Math.sin(f / 23) * 9 * u}px) rotateY(${interpolate(f, [0, 150], [20, -10])}deg)` }}>
            <Telephone largeur={l}>
              <div style={{ position: 'absolute', inset: `${barre}px 0 0 0`, background: C.fond, fontFamily: POLICE_TEXTE, color: C.nuit }}>
                <div style={{ background: '#fff', padding: l * 0.05, borderBottom: `1px solid ${C.bord}` }}>
                  <div style={{ fontWeight: 700, fontSize: l * 0.055 }}>Awa K.</div>
                  <div style={{ fontSize: l * 0.04, color: C.gris }}>Appartement 3 pièces, Cocody</div>
                </div>
                <div style={{ padding: l * 0.045, display: 'flex', flexDirection: 'column', gap: l * 0.035 }}>
                  {MESSAGES.map((m) => {
                    const a = spring({ frame: f - m.de, fps, config: { damping: 13, stiffness: 160 } })
                    return (
                      <div key={m.t} style={{ alignSelf: m.moi ? 'flex-end' : 'flex-start', maxWidth: '80%', padding: `${l * 0.032}px ${l * 0.042}px`, borderRadius: l * 0.05, fontSize: l * 0.052, lineHeight: 1.3, background: m.moi ? C.nuit : '#fff', color: m.moi ? '#fff' : C.nuit, scale: `${a}`, transformOrigin: m.moi ? '100% 100%' : '0 100%', boxShadow: `0 ${l * 0.01}px ${l * 0.03}px rgba(26,31,46,0.12)` }}>
                        {m.t}
                      </div>
                    )
                  })}
                </div>
              </div>
              {/* Appel audio */}
              <div style={{ position: 'absolute', inset: 0, translate: `0 ${(1 - appel) * 100}%`, background: `radial-gradient(circle at 50% 35%, #0c4f55, ${C.nuitProfond} 75%)`, fontFamily: POLICE_TEXTE, color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: l * 0.5 }}>
                <div style={{ position: 'relative', width: l * 0.36, height: l * 0.36 }}>
                  {[0, 1].map((i) => {
                    const o = ((f + i * 14) % 28) / 28
                    return <div key={i} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `${l * 0.012}px solid ${C.turquoise}`, scale: `${1 + o * 0.8}`, opacity: 1 - o }} />
                  })}
                  <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: C.turquoise, color: C.nuit, fontWeight: 700, fontSize: l * 0.15, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>AK</div>
                </div>
                <div style={{ marginTop: l * 0.1, fontSize: l * 0.085, fontWeight: 700 }}>Awa K.</div>
                <div style={{ fontSize: l * 0.052, opacity: 0.8, fontVariantNumeric: 'tabular-nums' }}>{f < 104 ? 'Appel Keyli…' : `En ligne · 0:0${Math.min(9, minute)}`}</div>
                <div style={{ display: 'flex', gap: l * 0.02, height: l * 0.2, alignItems: 'center', marginTop: l * 0.1 }}>
                  {Array.from({ length: 13 }, (_, i) => (
                    <div key={i} style={{ width: l * 0.022, borderRadius: l, background: C.turquoise, height: l * (0.03 + (f > 104 ? 0.15 * Math.abs(Math.sin(f / 4 + i * 1.7)) * (0.5 + 0.5 * random(`v${i}`)) : 0)) }} />
                  ))}
                </div>
                <div style={{ marginTop: l * 0.16, width: l * 0.19, height: l * 0.19, borderRadius: '50%', background: C.rouge, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg viewBox="0 0 24 24" width={l * 0.1} style={{ rotate: '135deg' }}>
                    <path fill="#fff" d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
                  </svg>
                </div>
              </div>
            </Telephone>
          </div>
        </div>
      </Partage>
    </AbsoluteFill>
  )
}

// 8. Montage rapide : un type de bien par temps, sur le mur des annonces
const BIENS = ['Studios', 'Appartements', 'Maisons', 'Villas', 'Terrains', 'Bureaux', 'Commerces', 'Hôtels']
export const Biens: React.FC = () => {
  const f = useCurrentFrame()
  const { portrait, u, width: W, height: H } = useFormat()
  const i = Math.min(BIENS.length - 1, Math.max(0, Math.floor(f / 15)))
  const l = f - i * 15
  const L = (portrait ? 1900 : 2500) * u
  const e = interpolate(l, [0, 5], [1.5, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) })
  const coup = Math.max(0, 1 - l / 9)
  return (
    <AbsoluteFill style={{ background: C.nuitProfond, overflow: 'hidden' }}>
      <AbsoluteFill style={{ perspective: 1500 * u }}>
        <div style={{ position: 'absolute', left: (W - L) / 2, top: 0, transform: `rotateX(34deg) rotateZ(-15deg) translateY(${interpolate(f, [-12, 132], [-250, -1650]) * u}px) scale(${1.12 + coup * 0.03})`, transformOrigin: `50% ${H / 2}px` }}>
          <Morceau image="mur" zone={[754 / 2420, 0.115, 1510 / 2420, 0.885]} ratio={1440 / 2700} largeur={L} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, rgba(16,20,31,0.88) 0%, rgba(16,20,31,${0.6 - coup * 0.18}) 60%, rgba(16,20,31,0.8) 100%)` }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily: POLICE_TITRE, fontWeight: 700, color: i % 2 ? C.turquoise : '#fff' }}>
        <div style={{ fontSize: (portrait ? 168 : 230) * u, letterSpacing: -4 * u, scale: `${e}`, filter: `blur(${Math.max(0, 4 - l) * 3 * u}px)`, textShadow: `0 ${10 * u}px ${50 * u}px rgba(0,0,0,0.6)` }}>{BIENS[i]}</div>
        <div style={{ display: 'flex', gap: 14 * u, marginTop: 50 * u }}>
          {BIENS.map((b, k) => (
            <div key={b} style={{ width: (k === i ? 70 : 18) * u, height: 18 * u, borderRadius: 99, background: k <= i ? C.turquoise : 'rgba(255,255,255,0.3)' }} />
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// 9. Signature et appel à l'action
export const Signature: React.FC = () => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { portrait, u } = useFormat()
  const s = spring({ frame: f - 2, fps, config: { damping: 15, stiffness: 100 } })
  const pastille = (d: number) => spring({ frame: f - d, fps, config: { damping: 13, stiffness: 130 } })
  return (
    <AbsoluteFill>
      <Decor clair graine={6} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', scale: `${interpolate(f, [0, 210], [1, 1.05])}`, padding: `0 ${80 * u}px`, fontFamily: POLICE_TEXTE, color: C.nuit }}>
        <Img src={staticFile('keyli-logo-960.png')} style={{ width: (portrait ? 700 : 560) * u, opacity: Math.min(1, s * 1.5), scale: `${0.7 + 0.3 * s}` }} />
        <Titre titre="Le logement de confiance," accent="vérifié avant vous." clair debut={14} taille={portrait ? 86 : 76} />
        <div style={{ marginTop: 50 * u, padding: `${26 * u}px ${54 * u}px`, borderRadius: 999, background: C.turquoise, color: C.nuit, fontWeight: 700, fontSize: (portrait ? 44 : 42) * u, scale: `${pastille(46) * (1 + 0.02 * Math.sin(f / 7))}`, boxShadow: `0 ${24 * u}px ${50 * u}px -${18 * u}px rgba(0,168,152,0.8)` }}>
          Publiez gratuitement{portrait ? <br /> : ' '}jusqu’au 31 décembre 2027
        </div>
        <div style={{ marginTop: 36 * u, fontSize: (portrait ? 42 : 36) * u, fontWeight: 600, opacity: prog(f, 66, 20) }}>Sur le web et sur l’App Store</div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: (portrait ? 110 : 40) * u, textAlign: 'center', fontFamily: POLICE_TEXTE, fontSize: 24 * u, color: C.gris, opacity: prog(f, 80, 20) }}>
        Images du site Keyli. Annonces et conversation présentées à titre d’illustration.
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: entre(f, 196, 210, 0, 1) }} />
    </AbsoluteFill>
  )
}
