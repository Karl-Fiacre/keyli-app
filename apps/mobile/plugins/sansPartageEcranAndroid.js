// Android : retire le module de partage d'écran d'Agora, inutile à Keyli
// (appels audio seulement). Il ajoute l'autorisation
// FOREGROUND_SERVICE_MEDIA_PROJECTION, que Google Play refuse sans une
// fonction de partage d'écran à déclarer (version 15, 2026-12-20).
// Méthode du README de react-native-agora. Contrôle de l'autorisation :
// scripts/verifier-autorisations-android.sh
const { withProjectBuildGradle } = require('expo/config-plugins')

const EXCLUSION = `
// Keyli : pas de partage d'écran (plugins/sansPartageEcranAndroid.js)
allprojects {
  configurations.configureEach {
    exclude group: 'io.agora.rtc', module: 'full-screen-sharing'
  }
}
`

module.exports = function sansPartageEcranAndroid(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      throw new Error('sansPartageEcranAndroid : build.gradle en Groovy attendu')
    }
    if (!config.modResults.contents.includes("module: 'full-screen-sharing'")) {
      config.modResults.contents += EXCLUSION
    }
    return config
  })
}
