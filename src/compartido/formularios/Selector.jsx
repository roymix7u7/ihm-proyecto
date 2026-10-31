import { ChevronDown } from 'lucide-react'
import { claseEntrada } from './Campo.jsx'

// Desplegable con el estilo de los campos del sistema. Usa el <select> nativo para que
// funcione con teclado, lectores de pantalla y el selector propio del celular.
export default function Selector({ opciones, className = '', ...props }) {
  return (
    <div className="relative">
      <select {...props} className={`${claseEntrada} cursor-pointer appearance-none pr-12 font-semibold ${className}`}>
        {opciones.map(({ valor, etiqueta }) => (
          <option key={valor} value={valor}>
            {etiqueta}
          </option>
        ))}
      </select>
      <ChevronDown
        size={22}
        strokeWidth={2.5}
        className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-oro"
        aria-hidden="true"
      />
    </div>
  )
}
