import path from "path"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      // Connexion MCP : point d'accès et documents de découverte OAuth.
      '/mcp': { target: 'http://localhost:3001' },
      '/.well-known': { target: 'http://localhost:3001' },
    },
  },
  // `vite preview` (sert le build dist/) n'utilise PAS server.proxy : on le
  // duplique ici pour que /api atteigne le backend en mode preview aussi.
  preview: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      // Connexion MCP : point d'accès et documents de découverte OAuth.
      '/mcp': { target: 'http://localhost:3001' },
      '/.well-known': { target: 'http://localhost:3001' },
    },
  },
})
