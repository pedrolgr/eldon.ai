import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Usa o .env da raiz e expõe ao navegador somente a API_URL.
  envDir: '../../..',
  envPrefix: 'API_URL',
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
  ],
})
