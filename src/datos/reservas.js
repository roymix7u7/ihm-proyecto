import { ambientes } from './catalogos/ambientes.js'
import { metodosPago } from './catalogos/restaurante.js'
import { fechaHora } from '../compartido/fechas.js'
import { pedir } from './api.js'
import { invalidarOcupacion } from './disponibilidad.js'

// Reservas guardadas en PostgreSQL (tablas `reservas`, `pagos`, `comprobantes`) a través de api/datos.js.
// El servidor solo conoce el nombre del ambiente; aquí se completa con el catálogo (imágenes, textos).
function conCatalogo(reserva) {
  return {
    ...reserva,
    ambiente: ambientes.find((a) => a.id === reserva.ambientes_id) ?? reserva.ambiente,
    metodoPago: metodosPago.find((m) => m.id === reserva.pago?.metodos_pago_id) ?? reserva.metodoPago,
  }
}

export async function obtenerReserva(codigo) {
  const { reserva } = await pedir('reserva', { codigo })
  return conCatalogo(reserva)
}

export async function reservasDeUsuario() {
  const { reservas } = await pedir('reservas')
  return reservas.map(conCatalogo)
}

// Reenvía la confirmación con el comprobante PDF al correo de contacto. Lanza un error si falla.
export async function enviarConfirmacionReserva(codigo) {
  const { reserva } = await pedir('reenviarConfirmacion', { codigo })
  return conCatalogo(reserva)
}

export function esFutura(reserva) {
  return fechaHora(reserva.fecha, reserva.hora) > new Date()
}

// Porcentaje a devolver según la política de cancelación (el servidor aplica la misma regla).
export function porcentajeReembolso(reserva) {
  const horas = (fechaHora(reserva.fecha, reserva.hora) - new Date()) / 36e5
  if (horas > 48) return 100
  if (horas >= 24) return 50
  return 0
}

export async function cancelarReserva(id) {
  const { reserva } = await pedir('cancelar', { id })
  invalidarOcupacion()
  return conCatalogo(reserva)
}

export async function reprogramarReserva(id, cambios) {
  const { reserva } = await pedir('reprogramar', { id, ...cambios })
  invalidarOcupacion()
  return conCatalogo(reserva)
}

// Procesa el pago de la garantía. Si se aprueba, el servidor crea la reserva, el pago y el
// comprobante, y envía el correo de confirmación. Errores: `tipo` 'rechazo' | 'disponibilidad'.
export async function pagarReserva(borrador, metodo, datosPago) {
  const { reserva } = await pedir('pagar', { borrador, metodo, datosPago })
  invalidarOcupacion()
  return conCatalogo(reserva)
}
