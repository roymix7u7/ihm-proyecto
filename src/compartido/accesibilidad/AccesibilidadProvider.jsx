import { useLayoutEffect, useMemo, useState } from 'react'
import { AccesibilidadContext, ESCALAS, ESCALA_INICIAL } from './useAccesibilidad.js'

const CLAVE = 'ceniza-accesibilidad'

function leerEscala() {
  try {
    const guardada = Number(JSON.parse(localStorage.getItem(CLAVE))?.escala)
    return ESCALAS.includes(guardada) ? guardada : ESCALA_INICIAL
  } catch {
    return ESCALA_INICIAL
  }
}

// Preferencias de accesibilidad del visitante. Por ahora solo el tamaño: se aplica como
// `zoom` del body (ver index.css), así toda la página crece en proporción, como con el
// zoom del navegador.
export default function AccesibilidadProvider({ children }) {
  const [escala, setEscala] = useState(leerEscala)

  // useLayoutEffect: se aplica antes de pintar, sin parpadeo al cargar.
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--zoom', String(escala / 100))
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ escala }))
    } catch {
      // Sin almacenamiento (modo privado) la preferencia dura solo esta visita.
    }
  }, [escala])

  const valor = useMemo(() => {
    const indice = ESCALAS.indexOf(escala)
    return {
      escala,
      puedeReducir: indice > 0,
      puedeAumentar: indice < ESCALAS.length - 1,
      reducir: () => setEscala(ESCALAS[Math.max(indice - 1, 0)]),
      aumentar: () => setEscala(ESCALAS[Math.min(indice + 1, ESCALAS.length - 1)]),
      restablecer: () => setEscala(ESCALA_INICIAL),
    }
  }, [escala])

  return <AccesibilidadContext.Provider value={valor}>{children}</AccesibilidadContext.Provider>
}
