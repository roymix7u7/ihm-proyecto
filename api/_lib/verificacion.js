import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'

// Verificación de correo sin base de datos en el servidor: el código no se guarda en ningún
// lado. El servidor firma (correo + código + vencimiento) con HMAC y le entrega al navegador
// solo esa firma (el "token"). Para validar, el navegador devuelve el token junto con el
// código que escribió el usuario y el servidor vuelve a calcular la firma.

export const MINUTOS_VIGENCIA = 15

function secreto() {
  const valor = process.env.VERIFICACION_SECRETO
  if (valor) return valor
  if (process.env.VERCEL) throw new Error('Falta la variable de entorno VERIFICACION_SECRETO.')
  return 'secreto-solo-para-desarrollo-local'
}

function firmar(correo, codigo, expira) {
  return createHmac('sha256', secreto()).update(`${correo}|${codigo}|${expira}`).digest('hex')
}

export function normalizarCorreo(correo) {
  return typeof correo === 'string' ? correo.trim().toLowerCase() : ''
}

export function correoValido(correo) {
  return correo.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)
}

export function generarCodigo(correo) {
  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const expira = Date.now() + MINUTOS_VIGENCIA * 60_000
  return { codigo, expira, token: `${expira}.${firmar(correo, codigo, expira)}` }
}

// Devuelve null si el código es correcto, o el mensaje de error para el usuario.
export function revisarCodigo(correo, codigo, token) {
  const [textoExpira, firma] = String(token ?? '').split('.')
  const expira = Number(textoExpira)
  if (!expira || !firma) return 'No encontramos un código pendiente. Solicita uno nuevo.'
  if (Date.now() > expira) return 'El código venció. Solicita uno nuevo.'
  const esperada = Buffer.from(firmar(correo, String(codigo ?? ''), expira), 'hex')
  const recibida = Buffer.from(firma, 'hex')
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) {
    return 'El código no es correcto. Revisa el correo e inténtalo de nuevo.'
  }
  return null
}
