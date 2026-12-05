import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'

// Secreto del servidor: firma los tokens de sesión y los hashes de los códigos de verificación.
export const MINUTOS_VIGENCIA = 15
export const MAX_INTENTOS = 5
export const SEGUNDOS_ENTRE_ENVIOS = 60

export function secreto() {
  const valor = process.env.VERIFICACION_SECRETO
  if (valor) return valor
  if (process.env.VERCEL) throw new Error('Falta la variable de entorno VERIFICACION_SECRETO.')
  return 'secreto-solo-para-desarrollo-local'
}

export function firmar(texto) {
  return createHmac('sha256', secreto()).update(texto).digest('hex')
}

export function mismaFirma(a, b) {
  const x = Buffer.from(String(a), 'hex')
  const y = Buffer.from(String(b), 'hex')
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y)
}

export function normalizarCorreo(correo) {
  return typeof correo === 'string' ? correo.trim().toLowerCase() : ''
}

export function correoValido(correo) {
  return correo.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)
}

// El código se envía por correo; en la base solo se guarda este hash.
export function generarCodigo() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

export function hashCodigo(correo, codigo) {
  return firmar(`verificacion|${correo}|${codigo}`)
}
