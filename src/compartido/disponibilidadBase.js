import { horariosAtencion, parametros } from '../datos/catalogos/restaurante.js'
import { aTexto, deTexto, hoy, sumarDias } from './fechas.js'

// Cálculo de disponibilidad (equivale a la tabla `disponibilidades` del modelo de BD).
// Es puro: recibe los ambientes y las reservas confirmadas, así lo usan el navegador
// (src/datos/disponibilidad.js) y el servidor al confirmar un pago (api/_lib/reservas.js).
//   ambientes: [{ id, aforo_maximo, ... }]
//   reservas:  [{ id, ambientes_id, fecha 'AAAA-MM-DD', hora 'HH:MM', numero_comensales }] (solo confirmadas)

// Número pseudoaleatorio estable a partir de un texto: la misma fecha y hora siempre
// dan la misma ocupación simulada de otros clientes, coherente entre pantallas.
export function hash(texto) {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

export function turnosDelDia(textoFecha) {
  const dia = deTexto(textoFecha).getDay()
  return horariosAtencion.filter((h) => h.es_activo && h.dia_semana === dia).flatMap((h) => h.turnos)
}

export function rangoFechas() {
  const minima = sumarDias(hoy(), 1)
  const maxima = sumarDias(hoy(), parametros.dias_anticipacion_maxima)
  return { minima, maxima }
}

export function estadoFecha(textoFecha) {
  const fecha = deTexto(textoFecha)
  const { minima, maxima } = rangoFechas()
  if (fecha < minima) return { disponible: false, motivo: 'Fecha pasada' }
  if (fecha > maxima) return { disponible: false, motivo: 'Fuera del rango de reservas' }
  if (turnosDelDia(textoFecha).length === 0) return { disponible: false, motivo: 'Cerrado los lunes' }
  if (hash(`cerrado-${textoFecha}`) < 0.06) return { disponible: false, motivo: 'Sin disponibilidad' }
  return { disponible: true }
}

function personasReservadas(reservas, ambienteId, fecha, hora, excluirReservaId) {
  return reservas
    .filter(
      (r) => r.id !== excluirReservaId && r.ambientes_id === ambienteId && r.fecha === fecha && r.hora === hora,
    )
    .reduce((total, r) => total + r.numero_comensales, 0)
}

// Ocupación simulada de otros clientes + reservas reales guardadas en la base de datos.
function ocupacion(reservas, ambiente, fecha, hora, excluirReservaId) {
  const base = Math.floor(hash(`${fecha}-${hora}-${ambiente.id}`) * (ambiente.aforo_maximo + 4))
  return Math.min(ambiente.aforo_maximo, base) + personasReservadas(reservas, ambiente.id, fecha, hora, excluirReservaId)
}

export function disponibilidadAmbientes({ ambientes, reservas }, fecha, hora, personas, excluirReservaId) {
  return ambientes.map((ambiente) => {
    if (personas > ambiente.aforo_maximo) {
      return { ambiente, disponible: false, motivo: `Este ambiente recibe hasta ${ambiente.aforo_maximo} personas.` }
    }
    const libres = ambiente.aforo_maximo - ocupacion(reservas, ambiente, fecha, hora, excluirReservaId)
    if (libres < personas) {
      return {
        ambiente,
        disponible: false,
        motivo: 'No disponible por número de personas y/o fecha y hora seleccionados anteriormente.',
      }
    }
    return { ambiente, disponible: true }
  })
}

// Un horario está disponible si al menos un ambiente puede recibir al grupo.
export function horariosDisponibles(contexto, fecha, personas, excluirReservaId) {
  if (!estadoFecha(fecha).disponible) return []
  const esHoyMasUno = fecha === aTexto(sumarDias(hoy(), 1))
  return turnosDelDia(fecha).map((hora) => {
    const algunAmbiente = disponibilidadAmbientes(contexto, fecha, hora, personas, excluirReservaId).some(
      (a) => a.disponible,
    )
    const saturado = hash(`turno-${fecha}-${hora}`) < 0.18
    return { hora, disponible: algunAmbiente && !saturado && !(esHoyMasUno && hora === '13:00') }
  })
}

// Horarios en los que un ambiente concreto puede recibir al grupo (para reprogramar una reserva).
export function horariosParaAmbiente(contexto, fecha, personas, ambienteId, excluirReservaId) {
  if (!estadoFecha(fecha).disponible) return []
  return turnosDelDia(fecha).map((hora) => {
    const opcion = disponibilidadAmbientes(contexto, fecha, hora, personas, excluirReservaId).find(
      (a) => a.ambiente.id === ambienteId,
    )
    return { hora, disponible: Boolean(opcion?.disponible) }
  })
}

