import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './app/contexts/AuthProvider.tsx'
import { LocaleProvider } from './app/contexts/LocaleProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <LocaleProvider>
    <AuthProvider>
      <App />
    </AuthProvider>
  </LocaleProvider>,
)
