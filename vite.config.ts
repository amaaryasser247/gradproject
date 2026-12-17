import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

// Bundle report: ANALYZE=1 npm run build  ->  dist/stats.html
const analyze = process.env.ANALYZE === '1'

const PRELOAD_FONT_PATTERNS = [
  'josefin-sans-latin-400-normal',
  'cinzel-latin-700-normal',
]

function preloadPrimaryFonts(): PluginOption {
  return {
    name: 'preload-primary-fonts',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html
        const tags: string[] = []
        for (const fileName of Object.keys(ctx.bundle)) {
          if (
            fileName.endsWith('.woff2') &&
            PRELOAD_FONT_PATTERNS.some((p) => fileName.includes(p))
          ) {
            tags.push(
              `    <link rel="preload" href="/${fileName}" as="font" type="font/woff2" crossorigin />`
            )
          }
        }
        if (tags.length === 0) return html
        return html.replace('</head>', `${tags.join('\n')}\n  </head>`)
      },
    },
  }
}

const plugins: PluginOption[] = [react(), preloadPrimaryFonts()]
if (analyze) {
  plugins.push(
    visualizer({
      filename: 'dist/stats.html',
      gzipSize: true,
      brotliSize: true,
      template: 'treemap',
    })
  )
}

// https://vite.dev/config/
export default defineConfig({
  plugins,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/scheduler/')
          ) {
            return 'vendor-react'
          }
          if (id.includes('/react-router') || id.includes('/@remix-run/')) {
            return 'vendor-router'
          }
          if (id.includes('/@tanstack/')) {
            return 'vendor-query'
          }
          if (
            id.includes('/react-hook-form/') ||
            id.includes('/@hookform/') ||
            id.includes('/zod/')
          ) {
            return 'vendor-forms'
          }
          return undefined
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://casamood.runasp.net',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, '/api'),
      },
    },
  },
})
