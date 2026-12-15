/* eslint-disable no-undef */
// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'

// Versión de este build: hash corto de git + timestamp, para poder detectar
// desde el propio frontend cuando el navegador quedó con una versión vieja
// cacheada (ver src/componentes/UpdateBanner.jsx). Si no hay git disponible
// en el entorno de build, cae a solo timestamp.
function getBuildVersion() {
  try {
    const hash = execSync('git rev-parse --short HEAD').toString().trim()
    return `${hash}-${Date.now()}`
  } catch {
    return String(Date.now())
  }
}

const APP_VERSION = getBuildVersion()

// Emite dist/version.json con la versión de este build, para que el
// frontend ya corriendo en el navegador pueda compararla contra la propia.
function versionFilePlugin() {
  return {
    name: 'version-file',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: APP_VERSION }),
      })
    },
  }
}

// Íconos del escritorio del celular: apple-touch-icon (180x180, iPhone) y los de Android
// (192, 512 y 512 «maskable», que usa manifest.webmanifest). Los PNG viven como texto base64 en
// src/assets/brand/<nombre>.png.b64 (así se pueden subir por la API de GitHub, que solo acepta
// texto) y el build los escribe en dist/<nombre>.png. En `npm run dev` los sirve el middleware.
// og-lazarillo: la imagen que muestran WhatsApp, LinkedIn y Google al compartir el link (1200×630, Diego 14/12/2026).
const ICONOS = ['apple-touch-icon', 'icon-192', 'icon-512', 'icon-maskable-512', 'og-lazarillo']
const leerIcono = (n) => Buffer.from(readFileSync(path.resolve(__dirname, `src/assets/brand/${n}.png.b64`), 'utf8').trim(), 'base64')
function iconoCelularPlugin() {
  return {
    name: 'icono-celular',
    generateBundle() {
      ICONOS.forEach((n) => this.emitFile({ type: 'asset', fileName: `${n}.png`, source: leerIcono(n) }))
    },
    configureServer(server) {
      ICONOS.forEach((n) => server.middlewares.use(`/${n}.png`, (req, res) => {
        res.setHeader('Content-Type', 'image/png')
        res.end(leerIcono(n))
      }))
    },
  }
}

// En Windows la carpeta puede llegar como "c:\…" o "C:\…" según desde dónde se abrió la terminal
// (la de VS Code usa minúscula). Con dos páginas HTML, Vite busca el CSS de <style> de
// pantalla/index.html con una de las dos y no lo encuentra («No matching HTML proxy module»,
// 15/11/2026). Con la letra del disco siempre en mayúscula, el build sale igual desde cualquier lado.
const RAIZ = __dirname.replace(/^([a-z]):/, (_, d) => `${d.toUpperCase()}:`)

export default defineConfig({
  root: RAIZ,
  base: '/',
  plugins: [react(), versionFilePlugin(), iconoCelularPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
  // Dos páginas: la app (index.html) y la pantalla de TV (pantalla/index.html → /pantalla/), que va aparte y liviana
  // porque el navegador de las Smart TV se quedaba sin memoria con la app completa (Diego 14/11/2026).
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(RAIZ, 'index.html'),
        pantalla: path.resolve(RAIZ, 'pantalla/index.html'),
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'https://lazarilloapp-backend.onrender.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  // Sin esto, el escaneo inicial de `npm run dev` solo sigue los imports
  // ESTÁTICOS alcanzables desde el punto de entrada — cualquier página que
  // solo se visita después de navegar (Insumos, Configuración, etc.) podía
  // revelar dependencias de node_modules que Vite no había pre-empaquetado
  // todavía. Al descubrirlas recién ahí, Vite dispara una RE-OPTIMIZACIÓN +
  // recarga completa de la pestaña en pleno medio de la navegación — eso es
  // lo que se veía como "la URL cambia pero la pantalla se queda trabada"
  // (con varias recargas encimándose, nunca llegaba a asentarse una sola).
  // No pasa en producción (`vite build` no tiene este mecanismo), pero rompía
  // la experiencia de desarrollo. Con `entries` acá, el escaneo inicial cubre
  // TODAS las páginas de una, así no hay sorpresas a mitad de sesión.
  optimizeDeps: {
    entries: [
      'index.html',
      'src/paginas/**/*.jsx',
      'src/componentes/**/*.jsx',
    ],
  },
})
