import { EVENTO_SESION_EXPIRADA, guardarSesion, tokenActual } from './sesion.js'

// Llamada al backend (api/datos.js), que guarda todo en PostgreSQL.
// Los errores llegan como Error con el mensaje para el usuario y, si aplica,
// `campos` (errores por campo), `tipo` ('rechazo' | 'disponibilidad') o `sinVerificar`.
export async function pedir(accion, datos = {}) {
  const token = tokenActual()
  let respuesta
  try {
    respuesta = await fetch('/api/datos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify({ accion, datos }),
    })
  } catch {
    throw new Error('No pudimos conectarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }
  const cuerpo = await respuesta.json().catch(() => ({}))
  if (respuesta.ok) return cuerpo

  if (cuerpo.sesionExpirada) {
    guardarSesion(null)
    window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
  }
  const { error: mensaje, ...extra } = cuerpo
  throw Object.assign(new Error(mensaje ?? 'Ocurrió un error en el servidor. Inténtalo de nuevo.'), extra)
}
