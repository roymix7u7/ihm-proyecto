import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import useAccesibilidad, { ESCALA_INICIAL } from './useAccesibilidad.js'

const claseControl =
  'flex min-h-12 min-w-14 items-center justify-center rounded-lg bg-crema px-3 text-sm font-bold text-carbon transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oro disabled:cursor-not-allowed disabled:opacity-40'

// Panel desplegable de accesibilidad (diseño "Accesibilidad — panel abierto").
// Por ahora solo ofrece el tamaño de texto; alto contraste y resaltar enlaces quedan para después.
export default function PanelAccesibilidad({ id, onCerrar }) {
  const { escala, puedeReducir, puedeAumentar, reducir, aumentar, restablecer } = useAccesibilidad()
  const idTitulo = useId()
  const titulo = useRef(null)

  useEffect(() => {
    titulo.current?.focus()
    const alPresionar = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alPresionar)
    return () => document.removeEventListener('keydown', alPresionar)
  }, [onCerrar])

  return (
    <section
      id={id}
      role="dialog"
      aria-labelledby={idTitulo}
      className="absolute top-full right-3 z-50 mt-2 flex max-h-[calc(100dvh/var(--zoom,1)-var(--alto-barra)-16px)] w-[min(calc(100%-24px),30rem)] flex-col gap-5 overflow-y-auto rounded-2xl border border-oro bg-carbon p-5 text-crema shadow-[0_16px_32px_rgba(21,21,21,0.35)] sm:right-5 sm:p-6 md:right-10 xl:right-20"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 ref={titulo} id={idTitulo} tabIndex={-1} className="text-base font-bold uppercase outline-none">
          Accesibilidad
        </h2>
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar panel de accesibilidad"
          className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-crema text-carbon hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oro"
        >
          <X size={22} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>

      <hr className="border-crema/15" />

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-base font-semibold">Tamaño de texto</p>
        <div className="flex items-center gap-2" role="group" aria-label="Tamaño de texto">
          <button type="button" onClick={reducir} disabled={!puedeReducir} aria-label="Reducir texto" className={claseControl}>
            A−
          </button>
          <span
            className="flex min-h-12 min-w-20 items-center justify-center rounded-lg bg-oro px-3 text-sm font-bold text-carbon"
            aria-live="polite"
          >
            <span className="sr-only">Tamaño actual: </span>
            {escala}%
          </span>
          <button type="button" onClick={aumentar} disabled={!puedeAumentar} aria-label="Aumentar texto" className={claseControl}>
            A+
          </button>
        </div>
      </div>

      <hr className="border-crema/15" />

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={restablecer}
          disabled={escala === ESCALA_INICIAL}
          className="min-h-12 rounded-lg bg-crema px-4 text-sm font-bold text-carbon transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oro disabled:opacity-50"
        >
          Restablecer
        </button>
        <button
          type="button"
          onClick={onCerrar}
          className="min-h-12 rounded-lg border border-oro px-4 text-sm font-bold text-oro transition-colors hover:bg-oro hover:text-carbon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oro"
        >
          Cerrar
        </button>
      </div>
    </section>
  )
}
