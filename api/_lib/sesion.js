import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { firmar, mismaFirma } from './verificacion.js'

const scryptAsync = promisify(scrypt)
const DIAS_SESION = 30

// Contraseñas: se guarda "scrypt$sal$hash", nunca la contraseña.
export async function hashContrasena(contrasena) {
  const sal = randomBytes(16)
  const hash = await scryptAsync(contrasena, sal, 64)
  return `scrypt$${sal.toString('hex')}$${hash.toString('hex')}`
}

export async function contrasenaCorrecta(contrasena, guardado) {
  const [tipo, sal, hash] = String(guardado).split('$')
  if (tipo !== 'scrypt' || !sal || !hash) return false
  const calculado = await scryptAsync(String(contrasena), Buffer.from(sal, 'hex'), 64)
  const esperado = Buffer.from(hash, 'hex')
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado)
}

// Token de sesión "id.expira.firma": el servidor no guarda sesiones, solo comprueba la firma.
export function crearToken(usuarioId) {
  const expira = Date.now() + DIAS_SESION * 86_400_000
  return `${usuarioId}.${expira}.${firmar(`sesion|${usuarioId}|${expira}`)}`
}

export function usuarioDelToken(token) {
  const [id, expira, firma] = String(token ?? '').split('.')
  if (!/^\d+$/.test(id ?? '') || !(Number(expira) > Date.now())) return null
  return mismaFirma(firma, firmar(`sesion|${id}|${expira}`)) ? Number(id) : null
}
