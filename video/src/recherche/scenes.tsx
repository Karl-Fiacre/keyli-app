import React from 'react'
import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame } from 'remotion'
import { C, POLICE_TEXTE, POLICE_TITRE } from '../theme'
import {
  abs,
  CAMERA,
  Contour,
  Curseur,
  Fenetre,
  flotte,
  Mention,
  milliers,
  Mobile,
  Titre,
  useChoix,
  useVertical,
  va,
  VIF,
} from './elements'

const REBOND = Easing.out(Easing.back(1.5))

/* 1. Le désordre d'une recherche de logement */
const feuille: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  borderRadius: 6,
  boxShadow: '0 30px 60px rgba(0,0,0,.4)',
  boxSizing: 'border-box',
}

const Recu: React.FC<{ lignes: [string, string][]; total: string }> = ({ lignes, total }) => (
  <div style={{ ...feuille, background: '#fdfcf7', fontFamily: 'Consolas, monospace', color: '#3b3a36', padding: 26, fontSize: 22, lineHeight: 1.5 }}>
    <div style={{ fontWeight: 700, fontSize: 26, textAlign: 'center', borderBottom: '2px dashed #bbb7aa', paddingBottom: 10, marginBottom: 10 }}>REÇU</div>
    {lignes.map(([a, b]) => (
      <div key={a} style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{a}</span>
        <span>{b}</span>
      </div>
    ))}
    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px dashed #bbb7aa', marginTop: 10, paddingTop: 10, fontWeight: 700 }}>
      <span>TOTAL</span>
      <span>{total}</span>
    </div>
  </div>
)

const Carnet: React.FC<{ lignes: [texte: string, raye?: boolean][] }> = ({ lignes }) => (
  <div
    style={{
      ...feuille,
      padding: '34px 24px 20px 64px',
      background:
        'linear-gradient(90deg, transparent 48px, #e2888866 48px, #e2888866 50px, transparent 50px), repeating-linear-gradient(#fbf9ef 0 45px, #a9c3dd 45px 47px)',
      fontFamily: '"Segoe Script", "Ink Free", cursive',
      fontSize: 27,
      lineHeight: '47px',
      color: '#23407c',
      whiteSpace: 'nowrap',
    }}
  >
    {lignes.map(([texte, raye]) => (
      <div key={texte} style={raye ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
        {texte}
      </div>
    ))}
  </div>
)

const Message: React.FC<{ texte: string; heure: string; moi?: boolean }> = ({ texte, heure, moi }) => (
  <div style={{ ...feuille, background: moi ? '#d8f8c9' : '#fff', borderRadius: 22, padding: '20px 26px', fontFamily: POLICE_TEXTE, fontSize: 30, lineHeight: 1.35, color: '#1b2a22' }}>
    {texte}
    <div style={{ textAlign: 'right', fontSize: 20, color: '#718078' }}>{heure}</div>
  </div>
)

// Contenu, puis place en large (x, y), taille, angle, place en vertical (x, y)
const OBJETS: [React.ReactNode, number, number, number, number, number, number, number][] = [
  [<Carnet lignes={[['Studio Angré ?'], ['Rappeler samedi', true], ['Villa : déjà prise', true], ['2 pièces, à revoir'], ['Reste : ? ? ?']]} />, 400, 320, 440, 340, -7, 290, 560],
  [<Recu lignes={[['Visite', '5 000'], ['Taxi', '3 500']]} total="8 500" />, 1540, 740, 360, 270, 9, 800, 1270],
  [<Message texte="Bonjour, la maison est encore disponible ?" heure="08:12" moi />, 1450, 230, 520, 160, 4, 760, 700],
  [<Recu lignes={[['Visite', '5 000'], ['Taxi', '4 000']]} total="9 000" />, 330, 820, 360, 270, 11, 260, 1420],
  [<Message texte="Désolé, elle est déjà prise." heure="10:40" />, 1050, 900, 500, 125, -5, 720, 1590],
  [<Recu lignes={[['Visite', '10 000']]} total="10 000" />, 960, 190, 340, 235, -10, 790, 340],
  [<Message texte="Envoie d’abord les frais, je te montre après" heure="11:05" />, 1600, 480, 500, 160, -3, 400, 1740],
]

export const Desordre: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const [w, h] = F([1920, 1080], [1080, 1920])
  const vide = va(f, 176, 208, 0, 1, Easing.in(Easing.cubic))
  const centre = { position: 'absolute' } as const
  return (
    <AbsoluteFill>
      {OBJETS.map(([objet, x, y, l, ht, angle, vx, vy], i) => {
        const p = va(f, 4 + i * 15, 30 + i * 15, 0, 1)
        const X = F(x, vx)
        const Y = F(y, vy)
        const d = Math.max(0, Math.min(1, vide * 1.25 - i * 0.035))
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: l,
              height: ht,
              left: X - l / 2 + (w / 2 - X) * d,
              top: Y - ht / 2 + (h / 2 - Y) * d + (1 - p) * -900 + flotte(f + i * 40, 7, 34),
              transform: `rotate(${angle + (1 - p) * 40 + d * 200}deg) scale(${(1 + (1 - p) * 0.5) * (1 - d)})`,
              opacity: p,
            }}
          >
            {objet}
          </div>
        )
      })}
      <AbsoluteFill
        style={{
          background: `radial-gradient(${F('50% 42%', '80% 26%')} at 50% 50%, #10141ff5 0%, #10141fd0 60%, transparent 100%)`,
          opacity: va(f, 0, 20, 0, 1) * (1 - vide),
        }}
      />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Titre de={8} a={62} lignes={F(['Des numéros dans un carnet.'], ['Des numéros', 'dans un carnet.'])} taille={F(108, 112)} aligne="center" style={centre} />
        <Titre de={62} a={102} lignes={['Des photos', 'sur WhatsApp.']} taille={F(118, 120)} aligne="center" style={centre} />
        <Titre de={102} a={138} lignes={['Des visites', 'pour rien.']} taille={F(118, 124)} aligne="center" style={centre} />
        <Titre de={138} a={190} lignes={['Et votre maison,', 'elle est où\u00a0?']} accent={1} taille={F(136, 126)} aligne="center" style={centre} />
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

/* 2. Le logo s'ouvre sur la recherche */
const Logo: React.FC<{ de: number; largeur: number }> = ({ de, largeur }) => {
  const f = useCurrentFrame()
  const p = va(f, de, de + 26, 0, 1, REBOND)
  return <Img src={staticFile('keyli-logo-blanc-960.png')} style={{ width: largeur, opacity: Math.min(1, Math.max(0, p * 1.4)), transform: `scale(${0.7 + 0.3 * p})` }} />
}

export const Ouverture: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const v = useVertical()
  const z = va(f, 58, 84, 0, 1, Easing.in(Easing.cubic))
  const e = va(f, 70, 104, 0, 1)
  const bascule = va(f, 74, 150, 26, 0)
  return (
    <AbsoluteFill>
      {f > 68 && (
        <>
          <div style={{ ...abs(F(350, 262), F(290, 640)), perspective: 2200, opacity: e, transform: `scale(${0.6 + 0.4 * e}) translateY(${flotte(f)}px)` }}>
            {v ? (
              <Mobile l={520} images={[['tel-accueil', 0], ['tel-recherche', 138]]} />
            ) : (
              <Fenetre
                image="bureau-accueil"
                suite={[['bureau-recherche', 138]]}
                l={1220}
                h={720}
                style={{ transform: `rotateX(${bascule}deg)` }}
                vues={[[84, 720, 410, 1390], [128, 560, 470, 1180], [150, 720, 424, 1440], [230, 880, 560, 1180]]}
              >
                <Contour x={96} y={531} l={680} h={180} de={106} a={138} r={18} />
              </Fenetre>
            )}
          </div>
          <div style={{ position: 'absolute', left: F(200, 70), right: F(200, 60), top: F(60, 190) }}>
            <Titre de={84} a={152} lignes={F(['Toute votre recherche,', 'sur un seul écran.'], ['Toute votre', 'recherche, sur', 'un seul écran.'])} taille={F(88, 120)} aligne={F('center', 'left')} />
            <Titre de={152} lignes={['Pensée ici,', 'en Côte d’Ivoire.']} accent={1} taille={F(88, 120)} aligne={F('center', 'left')} />
          </div>
          <Mention />
        </>
      )}
      {f < 86 && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', transform: `scale(${1 + z * 14})`, opacity: 1 - va(f, 70, 84, 0, 1, Easing.linear) }}>
          <Logo de={4} largeur={F(720, 680)} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  )
}

/* 3. Un point sur la carte devient une annonce */
export const Carte: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const t = va(f, 128, 162, 0, 1, CAMERA)
  const angle = t * 180
  const dos = angle > 90
  const [l, h] = F([1080, 760], [980, 1060])
  const recul = va(f, 226, 262, 0, 1)
  return (
    <AbsoluteFill>
      <div style={abs(F(90, 70), F(320, 190))}>
        <Titre de={14} a={134} lignes={['Un quartier', 'vous plaît\u00a0?']} taille={F(104, 132)} />
        <Titre de={146} a={232} lignes={['Le prix', 'devient', 'une visite.']} accent={2} taille={F(112, 122)} />
        <Titre de={236} lignes={['Photos, prix,', 'distance\u00a0: tout', 'est là.']} taille={F(92, 122)} />
      </div>
      <div
        style={{
          ...abs(F(760, 50), F(160, 690)),
          perspective: 2400,
          transform: `translateY(${flotte(f)}px) translateX(${-recul * F(70, 0)}px) scale(${1 - recul * F(0.12, 0.06)})`,
        }}
      >
        <div style={{ width: l, height: h, transform: `rotateY(${F(-9, 0) * (1 - va(f, 0, 60, 0, 1)) + (dos ? angle - 180 : angle)}deg) scale(${1 - Math.sin(Math.PI * t) * 0.12})` }}>
          {!dos ? (
            <Fenetre
              image="bureau-carte"
              suite={[['bureau-carte-abidjan', 70]]}
              l={l}
              h={h}
              vues={F(
                [[20, 896, 547, 940], [56, 1000, 640, 640], [76, 1000, 640, 640], [104, 940, 540, 620]],
                [[20, 896, 547, 832], [56, 1000, 640, 560], [76, 1000, 640, 560], [104, 940, 540, 560]],
              )}
            >
              <Contour x={967} y={681} l={92} h={26} de={48} a={76} r={16} />
              <Curseur trajet={[[28, 860, 480], [64, 1016, 698], [114, 964, 552]]} clics={[66, 118]} />
              <Contour x={926} y={536} l={68} h={26} de={98} r={16} />
            </Fenetre>
          ) : (
            <Fenetre
              image="bureau-villa"
              l={l}
              h={h}
              vues={F(
                [[160, 528, 396, 920], [330, 528, 400, 800]],
                [[160, 528, 396, 600], [330, 528, 396, 520]],
              )}
            />
          )}
        </div>
      </div>
      {/* L'annonce au téléphone : distance et prix sur le même écran */}
      {f > 222 && (
        <div style={{ ...abs(F(1440, 540), F(130, 760)), transform: `translateY(${(1 - recul) * 1100 + flotte(f, 6, 48)}px) rotate(${(1 - recul) * 12}deg)` }}>
          <Mobile l={F(370, 460)} images={[['tel-distance', 0]]}>
            <Contour x={14} y={418} l={300} h={66} de={258} k={1} />
          </Mobile>
        </div>
      )}
      <Mention />
    </AbsoluteFill>
  )
}

/* 4. L'annonceur montre ses pièces */
export const Confiance: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const lumiere = va(f, 56, 106, -60, 160, Easing.inOut(Easing.quad))
  const p = va(f, 8, 50, 0, 1)
  const q = va(f, 128, 164, 0, 1)
  const b = va(f, 72, 104, 0, 1, REBOND)
  const l = F(420, 470)
  return (
    <AbsoluteFill>
      <div style={{ ...abs(F(150, 90), F(70, 720)), perspective: 2400 }}>
        <div style={{ position: 'relative', transform: `rotateY(${26 - 12 * p + flotte(f, 2)}deg) rotateX(5deg) translateY(${(1 - p) * 160}px) scale(${1 - q * 0.05})`, opacity: p }}>
          <Mobile l={l} images={[['tel-villa', 0]]}>
            <Contour x={90} y={455} l={82} h={24} de={62} r={10} k={1} />
            <div
              style={{
                position: 'absolute',
                top: '-20%',
                bottom: '-20%',
                width: '38%',
                left: `${lumiere}%`,
                transform: 'rotate(16deg)',
                background: 'linear-gradient(90deg, transparent, #8ff0e677, #ffffffcc, #8ff0e677, transparent)',
              }}
            />
          </Mobile>
        </div>
      </div>
      {f > 72 && (
        <Img
          src={staticFile('keyli_verified_badge.svg')}
          style={{
            // Grand au centre, puis posé contre le téléphone quand le contrôle s'explique
            ...abs(F(1130 - 620 * q, 590 - 30 * q), F(400 + 160 * q, 860 - 40 * q)),
            width: F(480 - 230 * q, 420 - 40 * q),
            height: F(480 - 230 * q, 420 - 40 * q),
            transform: `scale(${b}) rotate(${(1 - b) * -40}deg) translateY(${flotte(f, 5, 44)}px)`,
            filter: 'drop-shadow(0 24px 40px rgba(0,0,0,.45))',
          }}
        />
      )}
      <div style={abs(F(850, 70), F(150, 180))}>
        <Titre de={16} a={126} lignes={F(['Et la confiance\u00a0?'], ['Et la', 'confiance\u00a0?'])} taille={F(128, 150)} />
        <Titre de={130} lignes={F(['L’annonceur montre ses pièces.', 'Keyli les contrôle.'], ['L’annonceur', 'montre ses pièces.', 'Keyli les contrôle.'])} accent={F(1, 2)} taille={F(70, 108)} />
      </div>
      <div style={{ ...abs(F(850, 110), F(420, 1270)), opacity: q, transform: `translate(${(1 - q) * 240}px, ${flotte(f, 5, 50)}px)` }}>
        <Fenetre image="bureau-accueil" l={F(980, 900)} h={F(520, 480)} vues={[[150, 1092, 410, 600], [230, 1092, 440, F(560, 540)]]}>
          <Contour x={850} y={386} l={480} h={72} de={186} />
        </Fenetre>
      </div>
      <Mention />
    </AbsoluteFill>
  )
}

/* 5. Un séjour : trois choix, un seul total */
const CHOIX: [string, string, string, string][] = [
  ['Votre chambre', 'Standard', '#e6eefb', C.bleu],
  ['Vos dates', '15 → 19 janvier', '#e0f6f3', '#00776b'],
  ['Par nuit', '45\u00a0000 F\u00a0CFA', '#ffffff', C.nuit],
]

export const Sejour: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const v = useVertical()
  const part = va(f, 84, 104, 0, 1, Easing.in(Easing.cubic))
  const uni = va(f, 168, 200, 0, 1, CAMERA)
  const ecran = va(f, 226, 262, 0, 1)
  return (
    <AbsoluteFill>
      <div style={abs(F(90, 70), F(320, 190))}>
        <Titre de={14} a={104} lignes={['Un séjour,', 'un hôtel\u00a0?']} taille={F(120, 140)} />
      </div>
      {f < 106 && (
        <div style={{ ...abs(F(900, 130), F(120, 640)), transform: `translateY(${flotte(f)}px) scale(${1 - part * 0.7})`, opacity: 1 - part }}>
          <Fenetre image="bureau-hotel-dates" l={F(900, 820)} h={F(840, 1060)} vues={[[20, 900, 450, F(900, 690)], [58, 1168, 360, F(560, 520)], [100, 1168, 330, F(470, 460)]]}>
            <Contour x={1012} y={255} l={311} h={60} de={56} />
            <Curseur trajet={[[34, 1000, 560], [76, 1180, 292]]} clics={[80]} />
          </Fenetre>
        </div>
      )}
      <AbsoluteFill style={{ opacity: 1 - ecran }}>
        {CHOIX.map(([nom, valeur, fond, couleur], i) => {
          const p = va(f, 106 + i * 7, 132 + i * 7, 0, 1, REBOND)
          const l = F(520, 780)
          const x = v ? 150 : 120 + i * 580
          const y = v ? 720 + i * 285 : 470
          const cx = F(960, 540) - l / 2
          const cy = v ? 1005 : 470
          return (
            f > 105 && (
              <div
                key={nom}
                style={{
                  position: 'absolute',
                  width: l,
                  height: F(250, 240),
                  left: x + (cx - x) * uni,
                  top: y + (cy - y) * uni + (1 - p) * 260,
                  opacity: Math.min(1, p) * (1 - va(f, 190, 204, 0, 1)),
                  background: fond,
                  borderRadius: 30,
                  padding: '40px 44px',
                  boxSizing: 'border-box',
                  fontFamily: POLICE_TEXTE,
                  color: couleur,
                  boxShadow: '0 40px 80px rgba(0,0,0,.35)',
                }}
              >
                <div style={{ fontSize: 36, fontWeight: 600 }}>{nom}</div>
                <div style={{ fontSize: F(54, 66), fontWeight: 700, letterSpacing: '-0.02em', marginTop: 14, whiteSpace: 'nowrap' }}>{valeur}</div>
              </div>
            )
          )
        })}
        {f > 190 && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: F(600, 1125),
              transform: `translate(-50%,-50%) scale(${va(f, 190, 216, 0.6, 1, REBOND)})`,
              opacity: va(f, 190, 200, 0, 1),
              background: '#fff',
              borderRadius: 36,
              padding: F('42px 76px', '52px 60px'),
              fontFamily: POLICE_TEXTE,
              textAlign: 'center',
              boxShadow: `0 0 120px ${C.turquoise}88, 0 50px 100px rgba(0,0,0,.4)`,
              whiteSpace: 'nowrap',
            }}
          >
            <div style={{ fontSize: 38, fontWeight: 600, color: C.gris }}>4 nuits, total</div>
            <div style={{ fontSize: F(108, 100), fontWeight: 700, letterSpacing: '-0.03em', color: C.nuit }}>{milliers(180000 * va(f, 192, 214, 0.25, 1))} F&nbsp;CFA</div>
          </div>
        )}
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: F(100, 70), right: F(100, 40), top: F(110, 190) }}>
        <Titre de={106} lignes={F(['La chambre, les dates, le prix\u00a0:', 'le total avant de réserver.'], ['Le total', 'avant', 'de réserver.'])} accent={F(1, 0)} taille={F(86, 132)} aligne={F('center', 'left')} />
      </div>
      {f > 224 && (
        <div style={{ ...abs(F(360, 270), F(350, 690)), perspective: 2400, opacity: ecran, transform: `translateY(${(1 - ecran) * 300}px)` }}>
          {v ? (
            <Mobile l={500} images={[['tel-chambres', 0]]} />
          ) : (
            <Fenetre image="bureau-hotel-dates" l={1200} h={670} style={{ transform: `rotateX(${(1 - ecran) * 30}deg)` }} vues={[[236, 720, 430, 1440], [330, 980, 528, 900]]}>
              <Contour x={1008} y={684} l={320} h={36} de={272} />
            </Fenetre>
          )}
        </div>
      )}
      <Mention />
    </AbsoluteFill>
  )
}

/* 6. Côté annonceur : publier est gratuit jusqu'au 31 décembre 2027 */
const PAGES: [string, string][] = [
  ['31', 'décembre 2026'],
  ['31', 'mars 2027'],
  ['30', 'juin 2027'],
  ['31', 'décembre 2027'],
]

export const Annonceur: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const v = useVertical()
  const cal = va(f, 200, 232, 0, 1, CAMERA)
  return (
    <AbsoluteFill>
      <div style={abs(F(90, 70), F(320, 190))}>
        <Titre de={14} a={84} lignes={['Vous avez', 'un bien\u00a0?']} taille={F(124, 150)} />
        <Titre de={88} a={204} lignes={F(['Publier', 'est gratuit', 'jusqu’au 31', 'décembre 2027.'], ['Publier est gratuit', 'jusqu’au', '31 décembre 2027.'])} accent={F(1, 0)} taille={F(106, 112)} />
        <Titre de={210} lignes={['D’Abidjan', 'à Korhogo.']} taille={F(124, 150)} />
      </div>
      {f < 234 && (
        <div style={{ ...abs(F(1040, 160), F(190, 690)), perspective: 1800, width: F(620, 760), transform: `translateX(${cal * 900}px) rotate(${cal * 12}deg)`, opacity: 1 - cal }}>
          <div style={{ height: 110, background: C.turquoise, borderRadius: '30px 30px 0 0', display: 'flex', justifyContent: 'space-around', alignItems: 'center', padding: '0 90px' }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ width: 30, height: 30, borderRadius: 15, background: C.nuit }} />
            ))}
          </div>
          <div style={{ position: 'relative', height: 560 }}>
            {PAGES.map(([jour, mois], i) => {
              const s = va(f, 40 + i * 28, 62 + i * 28, 0, i === PAGES.length - 1 ? 0 : 1, Easing.in(Easing.quad))
              return (
                <div
                  key={mois}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 9 - i,
                    background: i % 2 ? '#f3f7fb' : '#fff',
                    borderRadius: '0 0 30px 30px',
                    transformOrigin: '50% 0',
                    transform: `rotateX(${s * 105}deg)`,
                    opacity: s > 0.96 ? 0 : 1,
                    backfaceVisibility: 'hidden',
                    fontFamily: POLICE_TEXTE,
                    textAlign: 'center',
                    color: C.nuit,
                    boxShadow: '0 40px 90px rgba(0,0,0,.25)',
                  }}
                >
                  <div style={{ fontFamily: POLICE_TITRE, fontSize: 270, fontWeight: 700, lineHeight: 1.16, color: C.bleu }}>{jour}</div>
                  <div style={{ fontSize: 52, fontWeight: 700 }}>{mois}</div>
                  <div style={{ fontSize: 40, fontWeight: 600, color: '#00776b', marginTop: 22 }}>Publication gratuite</div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {f > 200 && (
        <div style={{ ...abs(F(790, 262), F(150, 640)), perspective: 2400, transform: `translateX(${(1 - cal) * -300}px) translateY(${flotte(f)}px)`, opacity: cal }}>
          {v ? (
            <Mobile l={520} images={[['tel-carte', 0]]} />
          ) : (
            <Fenetre
              image="bureau-carte"
              l={1060}
              h={780}
              style={{ transform: `rotateY(${(1 - cal) * -30 - 5}deg)` }}
              vues={[[214, 896, 560, 860], [316, 896, 520, 980]]}
            />
          )}
        </div>
      )}
      <Mention />
    </AbsoluteFill>
  )
}

/* 7. De l'ordinateur au téléphone, avec le guide */
export const Partout: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const r = va(f, 34, 78, 0, 1, CAMERA)
  const lt = F(400, 520)
  return (
    <AbsoluteFill>
      <div
        style={{
          ...abs(F(330, 50), F(170, 700)),
          perspective: 2400,
          transform: F(`translate(${r * 150}px, ${r * 60}px) scale(${1 - r * 0.22})`, `translate(0, ${-r * 160}px) scale(${1 - r * 0.45})`),
          transformOrigin: '100% 50%',
          opacity: F(1, 1 - va(f, 50, 80, 0, 1)),
        }}
      >
        <Fenetre
          image="bureau-recherche"
          suite={F([['guide-bureau-2', 146]], [])}
          l={F(1260, 980)}
          h={F(760, 900)}
          style={{ transform: `rotateY(${r * F(-10, 0)}deg)` }}
          vues={[[0, 720, 434, 1440]]}
        />
      </div>
      <div style={{ ...abs(F(770, 540 - lt * 0.53), F(100, 650)), transform: `translateY(${(1 - r) * 1200 + flotte(f, 7, 45)}px) rotate(${(1 - r) * 14}deg)` }}>
        <Mobile l={lt} images={[['tel-recherche', 0], ['guide-tel-1', 146], ['guide-tel-4', 214]]} />
      </div>
      <div style={abs(F(90, 70), F(330, 170))}>
        <Titre de={44} a={134} lignes={F(['Au bureau', 'comme au', 'téléphone.'], ['Au bureau comme', 'au téléphone.'])} taille={F(112, 110)} />
        <Titre de={140} lignes={['Et un guide', 'vous montre', 'tout, pas à pas.']} accent={2} taille={F(92, 126)} />
      </div>
      <Mention />
    </AbsoluteFill>
  )
}

/* 8. Signature */
export const Signature: React.FC = () => {
  const f = useCurrentFrame()
  const F = useChoix()
  const m = va(f, 52, 82, 0, 1, CAMERA)
  const n = va(f, 128, 160, 0, 1)
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: '50%', top: F(540 - 290 * m, 960 - 460 * m), transform: `translate(-50%,-50%) scale(${1 - m * 0.3})` }}>
        <Logo de={8} largeur={F(720, 760)} />
      </div>
      <div style={{ position: 'absolute', left: F(100, 50), right: F(100, 50), top: F(440, 720) }}>
        <Titre de={66} lignes={F(['Votre maison mérite la confiance.'], ['Votre maison', 'mérite', 'la confiance.'])} taille={F(100, 130)} aligne="center" />
        <Titre
          de={100}
          police={POLICE_TEXTE}
          poids={600}
          couleur={VIF}
          lignes={F(['Cherchez et publiez, sur le web et sur iPhone.'], ['Cherchez et publiez,', 'sur le web et sur iPhone.'])}
          taille={F(46, 60)}
          aligne="center"
          style={{ marginTop: F(24, 44) }}
        />
      </div>
      <div style={{ ...abs(0, F(740, 1400)), right: 0, display: 'flex', justifyContent: 'center', opacity: n, transform: `translateY(${(1 - n) * 60}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40, background: '#fff', borderRadius: 32, padding: '26px 52px 26px 36px', fontFamily: POLICE_TEXTE, boxShadow: '0 40px 90px rgba(0,0,0,.4)' }}>
          <Img src={staticFile('nguessan.png')} style={{ height: 170 }} />
          <div>
            <div style={{ fontSize: 32, fontWeight: 600, color: C.gris }}>Une solution</div>
            <div style={{ fontSize: 50, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f4f9e', whiteSpace: 'nowrap' }}>Nguessan-IT SARL</div>
          </div>
        </div>
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: va(f, 262, 279, 0, 1, Easing.linear) }} />
    </AbsoluteFill>
  )
}
