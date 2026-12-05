import * as v from '../../src/compartido/formularios/validaciones.js'
import { bd } from './bd.js'
import { enviarCorreoVerificacion, smtpConfigurado } from './correo.js'
import { ErrorApi } from './errores.js'
import { contrasenaCorrecta, crearToken, hashContrasena } from './sesion.js'
import {
  MAX_INTENTOS,
  MINUTOS_VIGENCIA,
  SEGUNDOS_ENTRE_ENVIOS,
  generarCodigo,
  hashCodigo,
  mismaFirma,
  normalizarCorreo,
} from './verificacion.js'

// Columnas que se devuelven al navegador: nunca la contraseña ni el código de verificación.
const PUBLICAS = ['id', 'nombre_completo', 'tipo_documento', 'dni', 'correo', 'telefono', 'correo_verificado', 'created_at', 'updated_at']

const texto = (valor) => (typeof valor === 'string' ? valor : '')
const limpiarNombre = (valor) => texto(valor).trim().replace(/\s+/g, ' ')

function exigirCampos(errores, mensaje) {
  if (Object.keys(errores).length) throw new ErrorApi(mensaje, 400, { campos: errores })
}

async function buscarPorCorreo(sql, correo) {
  const [usuario] = await sql`SELECT * FROM usuarios WHERE correo = ${normalizarCorreo(correo)}`
  return usuario
}

async function publico(sql, id) {
  const [usuario] = await sql`SELECT ${sql(PUBLICAS)} FROM usuarios WHERE id = ${id}`
  return usuario
}

export async function registrar(datos) {
  const sql = bd()
  const tipo = v.TIPOS_DOCUMENTO[datos.tipo_documento] ? datos.tipo_documento : 'DNI'
  const nuevo = {
    nombre_completo: limpiarNombre(datos.nombre_completo),
    tipo_documento: tipo,
    dni: v.limpiarDocumento(texto(datos.numero_documento), tipo),
    correo: normalizarCorreo(datos.correo),
    telefono: v.soloDigitos(texto(datos.telefono)),
  }
  // Las mismas reglas que el formulario: el servidor no confía en lo que valida el navegador.
  const errores = Object.fromEntries(
    Object.entries({
      nombre_completo: v.nombreCompleto(nuevo.nombre_completo),
      numero_documento: v.documento(nuevo.dni, tipo),
      correo: v.correo(nuevo.correo),
      telefono: v.telefono(nuevo.telefono),
      password: v.contrasena(texto(datos.password)),
    }).filter(([, error]) => error),
  )
  exigirCampos(errores, 'Revisa los campos marcados para crear tu cuenta.')

  const duplicados = await sql`
    SELECT correo, tipo_documento, dni FROM usuarios
    WHERE correo = ${nuevo.correo} OR (tipo_documento = ${tipo} AND dni = ${nuevo.dni})`
  for (const fila of duplicados) {
    if (fila.correo === nuevo.correo) errores.correo = 'Ya existe una cuenta con este correo.'
    if (fila.tipo_documento === tipo && fila.dni === nuevo.dni) errores.numero_documento = 'Ya existe una cuenta con este documento.'
  }
  exigirCampos(errores, 'No pudimos crear tu cuenta. Revisa los campos marcados.')

  try {
    const [usuario] = await sql`
      INSERT INTO usuarios ${sql({ ...nuevo, password_hash: await hashContrasena(datos.password) })}
      RETURNING ${sql(PUBLICAS)}`
    return { usuario }
  } catch (error) {
    // Dos registros simultáneos con el mismo correo o documento.
    if (error.code === '23505') {
      throw new ErrorApi('No pudimos crear tu cuenta. Revisa los campos marcados.', 400, {
        campos: { correo: 'Ya existe una cuenta con este correo o documento.' },
      })
    }
    throw error
  }
}

export async function iniciarSesion({ correo, password }) {
  const sql = bd()
  const usuario = await buscarPorCorreo(sql, correo)
  if (!usuario || !(await contrasenaCorrecta(password, usuario.password_hash))) {
    throw new ErrorApi('El correo o la contraseña no son correctos. Revisa tus datos e inténtalo de nuevo.', 401)
  }
  if (!usuario.correo_verificado) {
    throw new ErrorApi('Aún no verificas tu correo. Te enviamos un código para activar tu cuenta.', 403, {
      sinVerificar: true,
    })
  }
  return { token: crearToken(usuario.id), usuario: await publico(sql, usuario.id) }
}

export async function enviarCodigo({ correo }, { base }) {
  const sql = bd()
  const usuario = await buscarPorCorreo(sql, correo)
  if (!usuario) throw new ErrorApi('No encontramos una cuenta con este correo.', 404)
  if (usuario.correo_verificado) return { yaVerificado: true }
  const desdeUltimo = usuario.verificacion_enviada_at ? (Date.now() - usuario.verificacion_enviada_at) / 1000 : Infinity
  if (desdeUltimo < SEGUNDOS_ENTRE_ENVIOS) {
    throw new ErrorApi('Ya te enviamos un código hace menos de un minuto. Revisa tu correo o espera un momento.', 429)
  }

  const codigo = generarCodigo()
  const expira = new Date(Date.now() + MINUTOS_VIGENCIA * 60_000)
  await sql`
    UPDATE usuarios SET verificacion_hash = ${hashCodigo(usuario.correo, codigo)}, verificacion_expira = ${expira},
      verificacion_intentos = 0, verificacion_enviada_at = now()
    WHERE id = ${usuario.id}`

  const enlace = `${base}/verificar-correo?correo=${encodeURIComponent(usuario.correo)}&codigo=${codigo}`
  if (!smtpConfigurado()) {
    if (process.env.VERCEL) throw new ErrorApi('El envío de correos no está configurado en el servidor.', 500)
    // En desarrollo local sin credenciales SMTP, el código se muestra en la terminal de Vite.
    console.log(`\n[verificación] ${usuario.correo} → código ${codigo}\n${enlace}\n`)
    return { expira }
  }
  try {
    await enviarCorreoVerificacion({ para: usuario.correo, nombre: usuario.nombre_completo, codigo, enlace })
  } catch (error) {
    console.error('[verificación] Error al enviar el correo:', error)
    await sql`UPDATE usuarios SET verificacion_enviada_at = NULL WHERE id = ${usuario.id}`
    throw new ErrorApi('No pudimos enviar el correo de verificación. Inténtalo en unos minutos.', 502)
  }
  return { expira }
}

export async function verificarCodigo({ correo, codigo }) {
  const sql = bd()
  const usuario = await buscarPorCorreo(sql, correo)
  if (!usuario) throw new ErrorApi('No encontramos una cuenta con este correo.', 404)
  if (!usuario.correo_verificado) {
    if (!usuario.verificacion_hash) throw new ErrorApi('No encontramos un código pendiente. Solicita uno nuevo.')
    if (usuario.verificacion_expira < new Date()) throw new ErrorApi('El código venció. Solicita uno nuevo.')
    if (usuario.verificacion_intentos >= MAX_INTENTOS) {
      throw new ErrorApi('Hubo demasiados intentos con este código. Solicita uno nuevo.', 429)
    }
    const limpio = texto(String(codigo ?? '')).replace(/\D/g, '')
    if (!mismaFirma(hashCodigo(usuario.correo, limpio), usuario.verificacion_hash)) {
      await sql`UPDATE usuarios SET verificacion_intentos = verificacion_intentos + 1 WHERE id = ${usuario.id}`
      throw new ErrorApi('El código no es correcto. Revisa el correo e inténtalo de nuevo.')
    }
    await sql`
      UPDATE usuarios SET correo_verificado = true, verificacion_hash = NULL, verificacion_expira = NULL,
        verificacion_intentos = 0, updated_at = now()
      WHERE id = ${usuario.id}`
  }
  // Verificar el correo inicia la sesión, como un enlace mágico.
  return { token: crearToken(usuario.id), usuario: await publico(sql, usuario.id) }
}

export async function usuarioActual(_datos, { usuarioId }) {
  const usuario = await publico(bd(), usuarioId)
  if (!usuario) throw new ErrorApi('Tu sesión expiró. Inicia sesión otra vez.', 401, { sesionExpirada: true })
  return { usuario }
}

export async function actualizarUsuario(datos, { usuarioId }) {
  const sql = bd()
  const cambios = {
    nombre_completo: limpiarNombre(datos.nombre_completo),
    correo: normalizarCorreo(datos.correo),
    telefono: v.soloDigitos(texto(datos.telefono)),
  }
  const errores = Object.fromEntries(
    Object.entries({
      nombre_completo: v.nombreCompleto(cambios.nombre_completo),
      correo: v.correo(cambios.correo),
      telefono: v.telefono(cambios.telefono),
    }).filter(([, error]) => error),
  )
  exigirCampos(errores, 'No pudimos guardar los cambios. Revisa los campos marcados.')
  const [otro] = await sql`SELECT id FROM usuarios WHERE correo = ${cambios.correo} AND id <> ${usuarioId}`
  if (otro) exigirCampos({ correo: 'Este correo ya está registrado en otra cuenta.' }, 'No pudimos guardar los cambios. Revisa los campos marcados.')
  const [usuario] = await sql`
    UPDATE usuarios SET ${sql(cambios)}, updated_at = now() WHERE id = ${usuarioId} RETURNING ${sql(PUBLICAS)}`
  if (!usuario) throw new ErrorApi('Tu sesión expiró. Inicia sesión otra vez.', 401, { sesionExpirada: true })
  return { usuario }
}
