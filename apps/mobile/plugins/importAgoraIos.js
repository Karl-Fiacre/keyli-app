// iPhone : corrige un import du module d'appels react-native-agora 4.6.4.
// React Native 0.88 est livré précompilé : ses en-têtes ne se trouvent plus
// que sous <React/…>. Le module écrit "RCTBridge.h", d'où l'échec de la
// compilation de AgoraRtcSurfaceViewManager.mm (Codemagic, 2026-12-19).
// Même correction que dans le dépôt d'Agora, pas encore publiée : ce plugin
// ne fait plus rien (et peut être retiré) dès qu'une version la contient.
const fs = require('fs')
const path = require('path')
const { withDangerousMod } = require('expo/config-plugins')

const ANCIEN = '#import "RCTBridge.h"'
const CORRIGE = '#import <React/RCTBridge.h>'

module.exports = function importAgoraIos(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const module = path.dirname(
        require.resolve('react-native-agora/package.json', { paths: [config.modRequest.projectRoot] }),
      )
      const fichier = path.join(module, 'ios', 'AgoraRtcSurfaceViewManager.mm')
      const code = fs.readFileSync(fichier, 'utf8')
      if (code.includes(ANCIEN)) fs.writeFileSync(fichier, code.replace(ANCIEN, CORRIGE))
      return config
    },
  ])
}
