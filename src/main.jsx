import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.jsx'
import AccesibilidadProvider from './compartido/accesibilidad/AccesibilidadProvider.jsx'
import AuthProvider from './modulos/cuenta/AuthProvider.jsx'
import ReservaProvider from './modulos/reserva/ReservaProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AccesibilidadProvider>
        <AuthProvider>
          <ReservaProvider>
            <App />
          </ReservaProvider>
        </AuthProvider>
      </AccesibilidadProvider>
    </BrowserRouter>
  </StrictMode>,
)
