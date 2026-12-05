import { useEffect, useState } from 'react'
import { ambientes } from './catalogos/ambientes.js'
import { aTexto } from '../compartido/fechas.js'
import * as base from '../compartido/disponibilidadBase.js'
import { pedir } from './api.js'

// Disponibilidad en el navegador: la lógica está en compartido/disponibilidadBase.js y las
// reservas confirmadas de los próximos días se piden al servidor y se guardan en memoria.
// Mientras no llegan, se calcula solo con la ocupación simulada; al pagar, el servidor
// vuelve a comprobar el espacio con los datos reales, así que nunca se sobrevende.

let reservas = []
let carga = null
let cargadaEn = 0
const suscriptores = new Set()
const VIGENCIA_MS = 30_000

function contexto() {
  return { ambientes, reservas }
}

export function cargarOcupacion() {
  if (carga || Date.now() - cargadaEn < VIGENCIA_MS) return carga ?? Promise.resolve()
  const { minima, maxima } = base.rangoFechas()
  carga = pedir('ocupacion', { desde: aTexto(minima), hasta: aTexto(maxima) })
    .then((respuesta) => {
      reservas = respuesta.reservas
      cargadaEn = Date.now()
      suscriptores.forEach((avisar) => avisar())
    })
    .catch(() => {
      // Sin conexión: se sigue con la ocupación simulada; el servidor valida al pagar.
    })
    .finally(() => {
      carga = null
    })
  return carga
}

// Tras pagar, cancelar o reprogramar, la próxima consulta vuelve a pedir los datos.
export function invalidarOcupacion() {
  cargadaEn = 0
}

// Pide la ocupación al montar y devuelve un número que cambia cuando llegan datos nuevos:
// úsalo como dependencia de los useMemo que calculan disponibilidad.
export function useOcupacion() {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const avisar = () => setVersion((n) => n + 1)
    suscriptores.add(avisar)
    cargarOcupacion()
    return () => suscriptores.delete(avisar)
  }, [])
  return version
}

export const { turnosDelDia, rangoFechas, estadoFecha } = base

export function disponibilidadAmbientes(fecha, hora, personas, excluirReservaId) {
  return base.disponibilidadAmbientes(contexto(), fecha, hora, personas, excluirReservaId)
}

export function horariosDisponibles(fecha, personas, excluirReservaId) {
  return base.horariosDisponibles(contexto(), fecha, personas, excluirReservaId)
}

export function horariosParaAmbiente(fecha, personas, ambienteId, excluirReservaId) {
  return base.horariosParaAmbiente(contexto(), fecha, personas, ambienteId, excluirReservaId)
}
