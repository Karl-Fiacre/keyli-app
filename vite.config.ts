import { existsSync, renameSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Console d'administration séparée (`--mode admin`, docs/MODULES/admin.md
// « Console séparée ») : point d'entrée console-admin.html, fichiers statiques de
// public-admin/ (en-têtes stricts), sortie dans dist-admin/.
function consoleAdmin(): Plugin {
  return {
    name: 'keyli-console-admin',
    // Développement : toute page HTML demandée sert console-admin.html
    configureServer(serveur) {
      serveur.middlewares.use((req, _res, suite) => {
        if (req.headers.accept?.includes('text/html')) req.url = '/console-admin.html'
        suite()
      })
    },
    // Publication : console-admin.html devient index.html, servi par Cloudflare Pages
    // pour toutes les adresses de l'application (comportement SPA)
    writeBundle(options) {
      const dossier = options.dir ?? 'dist-admin'
      const page = path.join(dossier, 'console-admin.html')
      if (existsSync(page)) renameSync(page, path.join(dossier, 'index.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const admin = mode === 'admin'
  return {
    plugins: admin ? [react(), consoleAdmin()] : [react()],
    resolve: {
      // Alias « @/ » → src/, attendu par Shadcn/ui et utilisé dans tout le projet
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    ...(admin && {
      publicDir: 'public-admin',
      build: {
        outDir: 'dist-admin',
        rollupOptions: { input: fileURLToPath(new URL('./console-admin.html', import.meta.url)) },
      },
    }),
  }
})
