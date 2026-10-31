import { Link } from 'react-router'
import iconoCheck from '../../../assets/icons/check-blanco.svg'
import { pasos } from '../pasos.js'

// Círculo del paso (20 px en Figma). Va en rem para crecer junto con el texto
// cuando se usa el control de tamaño de accesibilidad, sin que el número se salga.
function Indicador({ estado, numero }) {
  const base = 'flex size-[1.625rem] shrink-0 items-center justify-center rounded-full'
  if (estado === 'completado') {
    return (
      <span className={`${base} bg-carbon`}>
        <img src={iconoCheck} alt="" width="10" height="10" className="size-[0.75rem]" />
      </span>
    )
  }
  return (
    <span
      className={`${base} text-[0.875rem] leading-none font-bold tabular-nums ${
        estado === 'actual' ? 'bg-oro text-white' : 'border-[1.5px] border-grafito text-grafito'
      }`}
    >
      {numero}
    </span>
  )
}

// Barra de progreso del checkout. Los pasos ya completados son enlaces para volver a editarlos.
export default function Stepper({ actual, bloqueado = false }) {
  const pasoActual = pasos[actual - 1]
  return (
    <nav aria-label="Progreso de la reserva" className="border-b border-linea px-5 pt-6 pb-5 md:px-10 lg:px-20 lg:pt-10 lg:pb-6">
      <div className="lg:hidden">
        <p className="text-sm text-grafito">
          Paso {actual} de 7 · <span className="font-semibold text-oro">{pasoActual.label}</span>
        </p>
        <div
          className="mt-3 h-1 w-full rounded-full bg-linea"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={7}
          aria-valuenow={actual}
          aria-label="Avance de la reserva"
        >
          <div className="h-full rounded-full bg-oro transition-all" style={{ width: `${(actual / 7) * 100}%` }} />
        </div>
      </div>

      <ol className="hidden flex-wrap items-center justify-between gap-x-8 gap-y-3 lg:flex">
        {pasos.map((paso) => {
          const estado = paso.numero < actual ? 'completado' : paso.numero === actual ? 'actual' : 'pendiente'
          const contenido = (
            <>
              <Indicador estado={estado} numero={paso.numero} />
              <span
                className={`text-sm ${
                  estado === 'actual' ? 'font-semibold text-oro' : estado === 'completado' ? 'text-carbon' : 'text-grafito'
                }`}
              >
                {paso.label}
              </span>
            </>
          )
          return (
            <li key={paso.numero}>
              {estado === 'completado' && paso.ruta && !bloqueado ? (
                <Link to={paso.ruta} className="flex items-center gap-2.5 rounded hover:underline">
                  {contenido}
                  <span className="sr-only">(completado, volver a este paso)</span>
                </Link>
              ) : (
                <span className="flex items-center gap-2.5" aria-current={estado === 'actual' ? 'step' : undefined}>
                  {contenido}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
