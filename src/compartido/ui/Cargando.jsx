import iconoSpinner from '../../assets/icons/spinner.svg'

// Estado de carga mientras llega la respuesta de la base de datos.
export default function Cargando({ texto = 'Cargando…' }) {
  return (
    <section className="flex flex-col items-center gap-5 px-5 py-32 text-center" role="status" aria-live="polite">
      <img src={iconoSpinner} alt="" width="56" height="56" className="animate-spin" />
      <p className="text-base text-grafito">{texto}</p>
    </section>
  )
}
