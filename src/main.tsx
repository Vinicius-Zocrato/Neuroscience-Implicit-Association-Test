import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { IATApp } from './iat'
import './global.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <IATApp />
  </StrictMode>,
)
