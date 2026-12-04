import { limpiarDocumento, soloDigitos } from '../compartido/formularios/validaciones.js'
import { esperar, guardar, leer, siguienteId } from './bd.js'

function sinPassword(usuario) {
  if (!usuario) return null
  const { password: _omitido, verificacion: _token, ...resto } = usuario
  return resto
}

// Las cuentas creadas antes de existir la verificación no tienen el campo: se consideran verificadas.
const estaVerificado = (usuario) => usuario.correo_verificado !== false

const buscarPorCorreo = (bd, correo) => bd.usuarios.find((u) => u.correo.toLowerCase() === correo.trim().toLowerCase())

async function llamarApi(ruta, cuerpo) {
  let respuesta
  try {
    respuesta = await fetch(`/api/${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    })
  } catch {
    throw new Error('No pudimos conectarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }
  const datos = await respuesta.json().catch(() => ({}))
  if (!respuesta.ok) throw new Error(datos.error ?? 'Ocurrió un error en el servidor. Inténtalo de nuevo.')
  return datos
}

export async function iniciarSesion(correo, password) {
  await esperar()
  const usuario = buscarPorCorreo(leer(), correo)
  if (!usuario || usuario.password !== password) {
    throw new Error('El correo o la contraseña no son correctos. Revisa tus datos e inténtalo de nuevo.')
  }
  if (!estaVerificado(usuario)) {
    const error = new Error('Aún no verificas tu correo. Te enviamos un código para activar tu cuenta.')
    error.sinVerificar = true
    throw error
  }
  return sinPassword(usuario)
}

export async function registrarUsuario(datos) {
  await esperar()
  const bd = leer()
  const correo = datos.correo.trim().toLowerCase()
  const errores = {}
  if (bd.usuarios.some((u) => u.correo.toLowerCase() === correo)) errores.correo = 'Ya existe una cuenta con este correo.'
  const tipoDocumento = datos.tipo_documento ?? 'DNI'
  const numeroDocumento = limpiarDocumento(datos.numero_documento, tipoDocumento)
  if (bd.usuarios.some((u) => (u.tipo_documento ?? 'DNI') === tipoDocumento && u.dni === numeroDocumento)) {
    errores.numero_documento = 'Ya existe una cuenta con este documento.'
  }
  if (Object.keys(errores).length) {
    const error = new Error('No pudimos crear tu cuenta. Revisa los campos marcados.')
    error.campos = errores
    throw error
  }
  const ahora = new Date().toISOString()
  const usuario = {
    id: siguienteId(bd.usuarios),
    nombre_completo: datos.nombre_completo.trim().replace(/\s+/g, ' '),
    tipo_documento: tipoDocumento, // no está en el modelo: 'DNI' | 'CE' | 'PASAPORTE'
    dni: numeroDocumento, // número del documento elegido (el modelo solo tiene la columna dni)
    correo,
    password: datos.password,
    telefono: soloDigitos(datos.telefono),
    correo_verificado: false, // no está en el modelo: se activa con el código enviado al correo
    created_at: ahora,
    updated_at: ahora,
  }
  bd.usuarios.push(usuario)
  guardar(bd)
  return sinPassword(usuario)
}

// Pide al servidor que envíe un código al correo y guarda el token firmado para validarlo después.
export async function enviarCodigoVerificacion(correo) {
  const usuario = buscarPorCorreo(leer(), correo)
  if (!usuario) throw new Error('No encontramos una cuenta con este correo en este navegador.')
  const { token, expira } = await llamarApi('enviar-verificacion', {
    correo: usuario.correo,
    nombre: usuario.nombre_completo,
  })
  const bd = leer()
  buscarPorCorreo(bd, correo).verificacion = { token, expira }
  guardar(bd)
  return { expira }
}

export async function verificarCorreo(correo, codigo) {
  const usuario = buscarPorCorreo(leer(), correo)
  if (!usuario) {
    // Los datos viven en localStorage: el enlace solo sirve en el navegador donde se creó la cuenta.
    throw new Error(
      'No encontramos esta cuenta en este navegador. Abre el enlace o escribe el código en el navegador donde te registraste.',
    )
  }
  if (estaVerificado(usuario)) return sinPassword(usuario)
  if (!usuario.verificacion?.token) throw new Error('No encontramos un código pendiente. Solicita uno nuevo.')
  await llamarApi('verificar-codigo', { correo: usuario.correo, codigo, token: usuario.verificacion.token })
  const bd = leer()
  const fila = buscarPorCorreo(bd, correo)
  fila.correo_verificado = true
  fila.updated_at = new Date().toISOString()
  delete fila.verificacion
  guardar(bd)
  return sinPassword(fila)
}

export function obtenerUsuario(id) {
  return sinPassword(leer().usuarios.find((u) => u.id === id))
}

export async function actualizarUsuario(id, datos) {
  await esperar()
  const bd = leer()
  const correo = datos.correo.trim().toLowerCase()
  if (bd.usuarios.some((u) => u.id !== id && u.correo.toLowerCase() === correo)) {
    const error = new Error('No pudimos guardar los cambios. Revisa los campos marcados.')
    error.campos = { correo: 'Este correo ya está registrado en otra cuenta.' }
    throw error
  }
  const usuario = bd.usuarios.find((u) => u.id === id)
  Object.assign(usuario, {
    nombre_completo: datos.nombre_completo.trim().replace(/\s+/g, ' '),
    correo,
    telefono: soloDigitos(datos.telefono),
    updated_at: new Date().toISOString(),
  })
  guardar(bd)
  return sinPassword(usuario)
}

export async function solicitarRecuperacion(correo) {
  await esperar(800)
  // Por seguridad, la respuesta es la misma exista o no la cuenta.
  return { correo: correo.trim().toLowerCase() }
}
