import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import AuthGate from './AuthGate.tsx'
import { Toaster } from "./components/ui/sonner"

createRoot(document.getElementById('root')!).render(
  <StrictMode>
        <AuthGate />
        <Toaster />
  </StrictMode>
)
