import * as v from '../../src/compartido/formularios/validaciones.js'
import { disponibilidadAmbientes, estadoFecha, turnosDelDia } from '../../src/compartido/disponibilidadBase.js'
import { fechaLarga, personasTexto, soles } from '../../src/compartido/fechas.js'
import {
  CODIGO_BILLETERA_RECHAZADO,
  metodosPago,
  parametros,
  TARJETA_RECHAZADA,
} from '../../src/datos/catalogos/restaurante.js'
import { crearComprobante } from '../../src/modulos/mi-reserva/comprobante.js'
import { bd } from './bd.js'
import { enviarCorreoReserva, smtpConfigurado } from './correo.js'
import { ErrorApi } from './errores.js'

const FECHA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^\d{2}:\d{2}$/
const texto = (valor) => (typeof valor === 'string' ? valor : '')

// El restaurante está en Lima (UTC−5, sin horario de verano); el servidor corre en UTC.
const instanteLima = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`)
const esFutura = (reserva) => instanteLima(reserva.fecha, reserva.hora) > new Date()

function porcentajeReembolso(reserva) {
  const horas = (instanteLima(reserva.fecha, reserva.hora) - new Date()) / 36e5
  if (horas > 48) return 100
  if (horas >= 24) return 50
  return 0
}

// --------------------------------------------------------------------- Lecturas --------

async function ambientesActivos(sql) {
  return sql`SELECT id, nombre, aforo_maximo FROM ambientes WHERE es_activo ORDER BY id`
}

async function confirmadasDelTurno(sql, fecha, hora) {
  return sql`
    SELECT id, ambientes_id, to_char(fecha, 'YYYY-MM-DD') AS fecha, to_char(hora, 'HH24:MI') AS hora, numero_comensales
    FROM reservas WHERE estado = 'confirmada' AND fecha = ${fecha} AND hora = ${hora}`
}

// Detalle con el pago aprobado y su comprobante, en la forma que usa la interfaz.
async function detalles(sql, condicion) {
  const filas = await sql`
    SELECT r.id, r.usuarios_id, r.ambientes_id, r.parametros_id,
           to_char(r.fecha, 'YYYY-MM-DD') AS fecha, to_char(r.hora, 'HH24:MI') AS hora,
           r.numero_comensales, r.comentarios, r.precio_por_persona::float8 AS precio_por_persona,
           r.monto_garantia::float8 AS monto_garantia, r.codigo_reserva, r.estado,
           r.contacto_nombre, r.contacto_telefono, r.contacto_correo,
           r.reembolso_porcentaje, r.reembolso_monto::float8 AS reembolso_monto, r.created_at, r.updated_at,
           a.nombre AS ambiente_nombre,
           p.id AS pago_id, p.metodos_pago_id, p.monto::float8 AS pago_monto, p.fecha_pago, p.transaccion_id,
           p.tarjeta_ultimos4, c.id AS comprobante_id, c.numero AS comprobante_numero, c.enviado_correo
    FROM reservas r
    JOIN ambientes a ON a.id = r.ambientes_id
    LEFT JOIN pagos p ON p.reservas_id = r.id AND p.estado = 'aprobado'
    LEFT JOIN comprobantes c ON c.pagos_id = p.id
    WHERE ${condicion}
    ORDER BY r.fecha, r.hora`
  return filas.map((f) => ({
    id: f.id,
    usuarios_id: f.usuarios_id,
    ambientes_id: f.ambientes_id,
    parametros_id: f.parametros_id,
    fecha: f.fecha,
    hora: f.hora,
    numero_comensales: f.numero_comensales,
    comentarios: f.comentarios,
    precio_por_persona: f.precio_por_persona,
    monto_garantia: f.monto_garantia,
    codigo_reserva: f.codigo_reserva,
    estado: f.estado,
    contacto: { nombre: f.contacto_nombre, telefono: f.contacto_telefono, correo: f.contacto_correo },
    reembolso: f.reembolso_porcentaje === null ? undefined : { porcentaje: f.reembolso_porcentaje, monto: f.reembolso_monto },
    created_at: f.created_at,
    updated_at: f.updated_at,
    ambiente: { id: f.ambientes_id, nombre: f.ambiente_nombre },
    pago: f.pago_id
      ? {
          id: f.pago_id,
          metodos_pago_id: f.metodos_pago_id,
          monto: f.pago_monto,
          fecha_pago: f.fecha_pago,
          transaccion_id: f.transaccion_id,
          tarjeta_ultimos4: f.tarjeta_ultimos4,
        }
      : undefined,
    metodoPago: metodosPago.find((m) => m.id === f.metodos_pago_id),
    comprobante: f.comprobante_id ? { id: f.comprobante_id, numero: f.comprobante_numero, enviado_correo: f.enviado_correo } : undefined,
  }))
}

async function reservaDelUsuario(sql, usuarioId, condicion) {
  const [reserva] = await detalles(sql, sql`r.usuarios_id = ${usuarioId} AND ${condicion}`)
  if (!reserva) throw new ErrorApi('No encontramos esta reserva.', 404)
  return reserva
}

// Reservas confirmadas entre dos fechas, sin datos personales: el navegador las usa
// para mostrar qué horarios y ambientes quedan libres.
export async function ocupacion({ desde, hasta }) {
  if (!FECHA.test(texto(desde)) || !FECHA.test(texto(hasta))) throw new ErrorApi('Rango de fechas no válido.')
  const reservas = await bd()`
    SELECT id, ambientes_id, to_char(fecha, 'YYYY-MM-DD') AS fecha, to_char(hora, 'HH24:MI') AS hora, numero_comensales
    FROM reservas WHERE estado = 'confirmada' AND fecha BETWEEN ${desde} AND ${hasta}`
  return { reservas }
}

export async function listar(_datos, { usuarioId }) {
  const sql = bd()
  return { reservas: await detalles(sql, sql`r.usuarios_id = ${usuarioId}`) }
}

export async function obtener({ codigo }, { usuarioId }) {
  const sql = bd()
  return { reserva: await reservaDelUsuario(sql, usuarioId, sql`r.codigo_reserva = ${texto(codigo)}`) }
}

// --------------------------------------------------------------------- Correo ----------

// Envía la confirmación con el comprobante en PDF y anota si salió.
async function enviarConfirmacion(sql, reserva) {
  let enviado = false
  try {
    if (!smtpConfigurado()) {
      if (process.env.VERCEL) throw new Error('SMTP no configurado')
      console.log(`\n[confirmación] ${reserva.contacto.correo} → reserva ${reserva.codigo_reserva} (sin SMTP, no se envió)\n`)
    } else {
      const doc = await crearComprobante(reserva)
      await enviarCorreoReserva({
        para: reserva.contacto.correo,
        nombre: reserva.contacto.nombre,
        codigo: reserva.codigo_reserva,
        filas: [
          ['Ambiente', reserva.ambiente.nombre],
          ['Fecha', fechaLarga(reserva.fecha)],
          ['Hora', `${reserva.hora} hrs`],
          ['Personas', personasTexto(reserva.numero_comensales)],
          ['Titular', reserva.contacto.nombre],
          ['Método de pago', reserva.metodoPago?.nombre ?? '-'],
          ['N.° de comprobante', reserva.comprobante?.numero ?? '-'],
        ],
        garantia: soles(reserva.monto_garantia),
        enlace: `${reserva.base}/mi-reserva/${reserva.codigo_reserva}`,
        pdf: Buffer.from(doc.output('arraybuffer')),
      })
    }
    enviado = true
  } catch (error) {
    console.error('[confirmación] Error al enviar el correo:', error)
  }
  if (reserva.comprobante) {
    await sql`UPDATE comprobantes SET enviado_correo = ${enviado} WHERE id = ${reserva.comprobante.id}`
    reserva.comprobante.enviado_correo = enviado
  }
  return enviado
}

export async function reenviarConfirmacion({ codigo }, { usuarioId, base }) {
  const sql = bd()
  const reserva = await reservaDelUsuario(sql, usuarioId, sql`r.codigo_reserva = ${texto(codigo)}`)
  if (!(await enviarConfirmacion(sql, { ...reserva, base }))) {
    throw new ErrorApi('No pudimos enviar el correo de confirmación. Inténtalo en unos minutos.', 502)
  }
  return { reserva: await reservaDelUsuario(sql, usuarioId, sql`r.id = ${reserva.id}`) }
}

// --------------------------------------------------------------------- Pago ------------

function motivoRechazo(metodo, datosPago) {
  if (metodo === 'tarjeta' && v.soloDigitos(texto(datosPago.numero)) === TARJETA_RECHAZADA) {
    return 'La entidad emisora rechazó la transacción.'
  }
  if (metodo !== 'tarjeta' && v.soloDigitos(texto(datosPago.codigo)) === CODIGO_BILLETERA_RECHAZADO) {
    return 'El código de aprobación expiró o no es válido.'
  }
  return null
}

function leerBorrador(borrador) {
  const b = borrador ?? {}
  const personas = Number(b.personas)
  const contacto = {
    nombre: texto(b.datos?.nombre).trim().replace(/\s+/g, ' '),
    telefono: v.soloDigitos(texto(b.datos?.telefono)),
    correo: texto(b.datos?.correo).trim().toLowerCase(),
  }
  const comentarios = texto(b.datos?.comentarios).trim()
  const valido =
    FECHA.test(texto(b.fecha)) &&
    HORA.test(texto(b.hora)) &&
    Number.isInteger(personas) &&
    personas >= parametros.personas_minimo &&
    personas <= parametros.personas_maximo &&
    Number.isInteger(Number(b.ambienteId)) &&
    !v.nombreCompleto(contacto.nombre) &&
    !v.telefono(contacto.telefono) &&
    !v.correo(contacto.correo) &&
    comentarios.length <= 500
  if (!valido) throw new ErrorApi('Los datos de la reserva no son válidos. Revisa los pasos anteriores.')
  if (!estadoFecha(b.fecha).disponible || !turnosDelDia(b.fecha).includes(b.hora)) {
    throw new ErrorApi('Esa fecha u hora ya no se puede reservar. Elige otro horario.', 409, { tipo: 'disponibilidad' })
  }
  return { fecha: b.fecha, hora: b.hora, personas, ambienteId: Number(b.ambienteId), contacto, comentarios }
}

export async function pagar({ borrador, metodo, datosPago = {} }, { usuarioId, base }) {
  const sql = bd()
  const reserva = leerBorrador(borrador)
  const metodoPago = metodosPago.find((m) => m.clave === metodo && m.is_active)
  if (!metodoPago) throw new ErrorApi('Elige un método de pago válido.')
  const monto = reserva.personas * parametros.garantia_por_persona
  const ultimos4 = metodo === 'tarjeta' ? v.soloDigitos(texto(datosPago.numero)).slice(-4) || null : null

  const rechazo = motivoRechazo(metodo, datosPago)
  if (rechazo) {
    await sql`
      INSERT INTO pagos ${sql({
        usuarios_id: usuarioId,
        metodos_pago_id: metodoPago.id,
        monto,
        transaccion_id: `TX-${Date.now()}`,
        estado: 'rechazado',
        tarjeta_ultimos4: ultimos4,
        motivo_rechazo: rechazo,
      })}`
    throw new ErrorApi(rechazo, 402, { tipo: 'rechazo' })
  }

  const id = await sql.begin(async (tx) => {
    // Un solo pago a la vez por turno: así dos personas no pueden ocupar el último espacio.
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`${reserva.fecha} ${reserva.hora}`}))`
    const contexto = { ambientes: await ambientesActivos(tx), reservas: await confirmadasDelTurno(tx, reserva.fecha, reserva.hora) }
    const opcion = disponibilidadAmbientes(contexto, reserva.fecha, reserva.hora, reserva.personas).find(
      (a) => a.ambiente.id === reserva.ambienteId,
    )
    if (!opcion?.disponible) {
      throw new ErrorApi('El ambiente dejó de estar disponible para ese horario. Elige otro ambiente u horario.', 409, {
        tipo: 'disponibilidad',
      })
    }
    const [{ n }] = await tx`SELECT nextval('secuencia_codigos')::int AS n`
    const [nueva] = await tx`
      INSERT INTO reservas ${tx({
        usuarios_id: usuarioId,
        ambientes_id: reserva.ambienteId,
        parametros_id: 1,
        fecha: reserva.fecha,
        hora: reserva.hora,
        numero_comensales: reserva.personas,
        comentarios: reserva.comentarios,
        precio_por_persona: parametros.garantia_por_persona,
        monto_garantia: monto,
        codigo_reserva: `CEN-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`,
        estado: 'confirmada',
        contacto_nombre: reserva.contacto.nombre,
        contacto_telefono: reserva.contacto.telefono,
        contacto_correo: reserva.contacto.correo,
      })}
      RETURNING id`
    const [pago] = await tx`
      INSERT INTO pagos ${tx({
        reservas_id: nueva.id,
        usuarios_id: usuarioId,
        metodos_pago_id: metodoPago.id,
        monto,
        transaccion_id: `TX-${Date.now()}`,
        estado: 'aprobado',
        tarjeta_ultimos4: ultimos4,
      })}
      RETURNING id`
    await tx`INSERT INTO comprobantes ${tx({ pagos_id: pago.id, numero: `B001-${String(n).padStart(8, '0')}` })}`
    return nueva.id
  })

  // El pago ya está aprobado: si el correo falla, la confirmación ofrece reenviarlo.
  const creada = await reservaDelUsuario(sql, usuarioId, sql`r.id = ${id}`)
  await enviarConfirmacion(sql, { ...creada, base })
  return { reserva: await reservaDelUsuario(sql, usuarioId, sql`r.id = ${id}`) }
}

// --------------------------------------------------------------------- Cambios ---------

export async function cancelar({ id }, { usuarioId }) {
  const sql = bd()
  const reserva = await reservaDelUsuario(sql, usuarioId, sql`r.id = ${Number(id) || 0}`)
  if (reserva.estado !== 'confirmada' || !esFutura(reserva)) throw new ErrorApi('Esta reserva ya no se puede cancelar.', 409)
  const porcentaje = porcentajeReembolso(reserva)
  await sql`
    UPDATE reservas SET estado = 'cancelada', reembolso_porcentaje = ${porcentaje},
      reembolso_monto = ${(reserva.monto_garantia * porcentaje) / 100}, updated_at = now()
    WHERE id = ${reserva.id} AND estado = 'confirmada'`
  return { reserva: await reservaDelUsuario(sql, usuarioId, sql`r.id = ${reserva.id}`) }
}

export async function reprogramar({ id, fecha, hora, comentarios }, { usuarioId }) {
  const sql = bd()
  const reserva = await reservaDelUsuario(sql, usuarioId, sql`r.id = ${Number(id) || 0}`)
  if (reserva.estado !== 'confirmada' || !esFutura(reserva)) throw new ErrorApi('Esta reserva ya no se puede modificar.', 409)
  const nuevoComentario = texto(comentarios).trim()
  if (!FECHA.test(texto(fecha)) || !HORA.test(texto(hora)) || nuevoComentario.length > 500) {
    throw new ErrorApi('Los datos del cambio no son válidos.')
  }
  if (!estadoFecha(fecha).disponible || !turnosDelDia(fecha).includes(hora)) {
    throw new ErrorApi('Esa fecha u hora no se puede reservar. Elige otra.', 409)
  }
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`${fecha} ${hora}`}))`
    const contexto = { ambientes: await ambientesActivos(tx), reservas: await confirmadasDelTurno(tx, fecha, hora) }
    const opcion = disponibilidadAmbientes(contexto, fecha, hora, reserva.numero_comensales, reserva.id).find(
      (a) => a.ambiente.id === reserva.ambientes_id,
    )
    if (!opcion?.disponible) throw new ErrorApi('Tu ambiente no tiene espacio en ese horario. Elige otra fecha u hora.', 409)
    await tx`
      UPDATE reservas SET fecha = ${fecha}, hora = ${hora}, comentarios = ${nuevoComentario}, updated_at = now()
      WHERE id = ${reserva.id}`
  })
  return { reserva: await reservaDelUsuario(sql, usuarioId, sql`r.id = ${reserva.id}`) }
}
