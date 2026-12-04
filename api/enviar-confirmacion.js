import { crearComprobante } from '../src/modulos/mi-reserva/comprobante.js'
import { fechaLarga, personasTexto, soles } from '../src/compartido/fechas.js'
import { enviarCorreoReserva, smtpConfigurado } from './_lib/correo.js'
import { urlBase } from './_lib/url.js'
import { correoValido, normalizarCorreo } from './_lib/verificacion.js'

const texto = (valor, maximo) => (typeof valor === 'string' ? valor.trim().slice(0, maximo) : '')

// Arma la reserva solo con campos validados: así nadie puede usar esta función para enviar
// contenido arbitrario con la marca del restaurante.
function leerReserva(cuerpo) {
  const reserva = {
    codigo_reserva: texto(cuerpo?.codigo_reserva, 20),
    comprobante: { numero: texto(cuerpo?.comprobante, 20) || '-' },
    ambiente: { nombre: texto(cuerpo?.ambiente, 60) },
    fecha: texto(cuerpo?.fecha, 10),
    hora: texto(cuerpo?.hora, 5),
    numero_comensales: Number(cuerpo?.personas),
    contacto: { nombre: texto(cuerpo?.nombre, 120), correo: normalizarCorreo(cuerpo?.correo) },
    metodoPago: { nombre: texto(cuerpo?.metodo, 40) || '-' },
    monto_garantia: Number(cuerpo?.monto),
    estado: 'confirmada',
  }
  const valida =
    /^CEN-\d{4}-\d{4,8}$/.test(reserva.codigo_reserva) &&
    /^\d{4}-\d{2}-\d{2}$/.test(reserva.fecha) &&
    /^\d{2}:\d{2}$/.test(reserva.hora) &&
    Number.isInteger(reserva.numero_comensales) &&
    reserva.numero_comensales >= 1 &&
    reserva.numero_comensales <= 30 &&
    Number.isFinite(reserva.monto_garantia) &&
    reserva.monto_garantia >= 0 &&
    reserva.monto_garantia <= 10_000 &&
    reserva.ambiente.nombre &&
    reserva.contacto.nombre &&
    correoValido(reserva.contacto.correo)
  return valida ? reserva : null
}

// POST /api/enviar-confirmacion  { codigo_reserva, comprobante, ambiente, fecha, hora, personas,
//                                  nombre, correo, metodo, monto }  →  { ok: true }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' })

  const reserva = leerReserva(req.body)
  if (!reserva) return res.status(400).json({ error: 'Los datos de la reserva no son válidos.' })

  const enlace = `${urlBase(req)}/mi-reserva/${reserva.codigo_reserva}`
  if (!smtpConfigurado()) {
    if (process.env.VERCEL) {
      return res.status(500).json({ error: 'El envío de correos no está configurado en el servidor.' })
    }
    console.log(`\n[confirmación] ${reserva.contacto.correo} → reserva ${reserva.codigo_reserva} (sin SMTP, no se envió)\n`)
    return res.status(200).json({ ok: true })
  }

  try {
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
        ['Método de pago', reserva.metodoPago.nombre],
        ['N.° de comprobante', reserva.comprobante.numero],
      ],
      garantia: soles(reserva.monto_garantia),
      enlace,
      pdf: Buffer.from(doc.output('arraybuffer')),
    })
  } catch (error) {
    console.error('[confirmación] Error al enviar el correo:', error)
    return res.status(502).json({ error: 'No pudimos enviar el correo de confirmación. Inténtalo en unos minutos.' })
  }
  return res.status(200).json({ ok: true })
}
