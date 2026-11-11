import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'

// Post build plugin to generate static sir.html and 404.html in dist
const postBuildFallbackPlugin = () => ({
  name: 'post-build-fallback',
  closeBundle() {
    const distDir = path.resolve(__dirname, 'dist')
    const indexHtml = path.resolve(distDir, 'index.html')
    if (fs.existsSync(indexHtml)) {
      const content = fs.readFileSync(indexHtml, 'utf8')
      // Create dist/404.html
      fs.writeFileSync(path.resolve(distDir, '404.html'), content)
      // Create dist/sir.html
      fs.writeFileSync(path.resolve(distDir, 'sir.html'), content)
      // Create dist/sir/index.html
      const sirDir = path.resolve(distDir, 'sir')
      if (!fs.existsSync(sirDir)) {
        fs.mkdirSync(sirDir, { recursive: true })
      }
      fs.writeFileSync(path.resolve(sirDir, 'index.html'), content)
    }
  }
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    postBuildFallbackPlugin(),
  ],
  server: {
    proxy: {
      '/api/silkpay': {
        target: 'https://api.silkpay.live',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/silkpay/, ''),
      },
    },
  },
  build: {
    assetsDir: '',
    rollupOptions: {
      output: {
        entryFileNames: '[name]-[hash].js',
        chunkFileNames: '[name]-[hash].js',
        assetFileNames: '[name]-[hash].[ext]',
      },
    },
  },
})
