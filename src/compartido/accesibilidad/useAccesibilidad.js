import { createContext, useContext } from 'react'

export const AccesibilidadContext = createContext(null)

// Escalas del tamaño de texto que ofrece el panel (porcentaje del tamaño base).
export const ESCALAS = [90, 100, 110, 125, 150, 175, 200]
export const ESCALA_INICIAL = 100

export default function useAccesibilidad() {
  const contexto = useContext(AccesibilidadContext)
  if (!contexto) throw new Error('useAccesibilidad debe usarse dentro de <AccesibilidadProvider>')
  return contexto
}
