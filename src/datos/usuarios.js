import { pedir } from './api.js'

// Cuentas de usuario guardadas en PostgreSQL (tabla `usuarios`) a través de api/datos.js.

// Devuelve { token, usuario }. Si la cuenta no verificó su correo, el error trae `sinVerificar`.
export function iniciarSesion(correo, password) {
  return pedir('iniciarSesion', { correo, password })
}

// Crea la cuenta sin verificar y sin iniciar sesión (ver VerificarCorreo.jsx).
export async function registrarUsuario(datos) {
  const { usuario } = await pedir('registrar', datos)
  return usuario
}

// Envía al correo un código de 6 dígitos (el servidor guarda solo su hash).
export function enviarCodigoVerificacion(correo) {
  return pedir('enviarCodigo', { correo })
}

// Devuelve { token, usuario }: verificar el correo inicia la sesión.
export function verificarCorreo(correo, codigo) {
  return pedir('verificarCodigo', { correo, codigo })
}

export async function usuarioActual() {
  const { usuario } = await pedir('usuarioActual')
  return usuario
}

export async function actualizarUsuario(datos) {
  const { usuario } = await pedir('actualizarUsuario', datos)
  return usuario
}

// La recuperación de contraseña sigue simulada: no envía ningún correo.
export async function solicitarRecuperacion(correo) {
  await new Promise((resolver) => setTimeout(resolver, 800))
  // Por seguridad, la respuesta es la misma exista o no la cuenta.
  return { correo: correo.trim().toLowerCase() }
}
