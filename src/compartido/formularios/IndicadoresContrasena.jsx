import { Circle, CircleCheck, CircleX } from 'lucide-react'
import { REQUISITOS_CONTRASENA } from './validaciones.js'

// Mientras se escribe, lo pendiente se ve en gris (no en rojo, para no regañar antes de tiempo);
// al salir del campo o al enviar, lo que falte pasa a rojo.
const estilos = {
  cumple: { Icono: CircleCheck, clase: 'text-exito', lector: 'cumplido' },
  pendiente: { Icono: Circle, clase: 'text-grafito', lector: 'pendiente' },
  falla: { Icono: CircleX, clase: 'text-error', lector: 'no cumplido' },
}

function Indicador({ estado, children }) {
  const { Icono, clase, lector } = estilos[estado]
  return (
    <li className={`flex items-center gap-2 text-sm ${clase}`}>
      <Icono size={18} className="shrink-0" aria-hidden="true" />
      <span>
        {children}
        <span className="sr-only">: {lector}</span>
      </span>
    </li>
  )
}

export function RequisitosContrasena({ id, valor, mostrarFallos }) {
  return (
    <ul id={id} aria-live="polite" aria-label="Requisitos de la contraseña" className="flex flex-col gap-1.5">
      {REQUISITOS_CONTRASENA.map((r) => (
        <Indicador key={r.id} estado={r.cumple(valor) ? 'cumple' : mostrarFallos ? 'falla' : 'pendiente'}>
          {r.texto}
        </Indicador>
      ))}
    </ul>
  )
}

// Solo aparece cuando ya se empezó a escribir la confirmación.
export function CoincidenciaContrasena({ id, valor, original, mostrarFallos }) {
  if (!valor) return null
  const coincide = valor === original
  return (
    <ul id={id} aria-live="polite" className="flex flex-col">
      <Indicador estado={coincide ? 'cumple' : mostrarFallos ? 'falla' : 'pendiente'}>
        {coincide ? 'Las contraseñas coinciden' : mostrarFallos ? 'Las contraseñas no coinciden' : 'Todavía no coinciden'}
      </Indicador>
    </ul>
  )
}
