import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { PersonStanding } from 'lucide-react'
import iconoCuenta from '../../assets/icons/account-circle.svg'
import useAuth from '../../modulos/cuenta/useAuth.js'
import PanelAccesibilidad from '../accesibilidad/PanelAccesibilidad.jsx'
import Button from '../ui/Button.jsx'

const enlaces = [
  { to: '/', label: 'Inicio' },
  { to: '/ambientes', label: 'Ambientes' },
  { to: '/menu', label: 'Menú' },
  { to: '/reservar', label: 'Reservar' },
  { to: '/mi-reserva', label: 'Mi Reserva' },
]

function claseEnlace({ isActive }) {
  return `relative text-base transition-colors hover:text-carbon ${
    isActive
      ? 'font-semibold text-carbon after:absolute after:-bottom-1 after:left-0 after:h-[1.5px] after:w-10 after:bg-oro'
      : 'text-grafito'
  }`
}

const claseIcono =
  'flex size-12 shrink-0 items-center justify-center rounded-full text-carbon transition-colors hover:bg-linea focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oro'

export default function Navbar() {
  const { pathname } = useLocation()
  // Qué está abierto ('menu' | 'accesibilidad') y en qué ruta: al navegar se cierra solo.
  const [desplegado, setDesplegado] = useState({ cual: null, ruta: pathname })
  const abierto = desplegado.ruta === pathname ? desplegado.cual : null
  const cerrar = () => setDesplegado({ cual: null, ruta: pathname })
  const alternar = (cual) => setDesplegado({ cual: abierto === cual ? null : cual, ruta: pathname })
  const { usuario } = useAuth()
  const enReserva = pathname.startsWith('/reservar')
  const cabecera = useRef(null)
  const barra = useRef(null)

  const menuAbierto = abierto === 'menu'

  // Alto real de la barra (cambia con el zoom y el tamaño de texto), para que el menú
  // y el panel nunca pasen del borde inferior de la pantalla y se puedan desplazar.
  useEffect(() => {
    const observador = new ResizeObserver(([entrada]) => {
      cabecera.current?.style.setProperty('--alto-barra', `${entrada.borderBoxSize[0].blockSize}px`)
    })
    observador.observe(barra.current)
    return () => observador.disconnect()
  }, [])

  // Cerrar con Esc o al tocar fuera de la cabecera.
  useEffect(() => {
    if (!abierto) return
    const cerrarTodo = () => setDesplegado((actual) => ({ ...actual, cual: null }))
    const alTocar = (e) => !cabecera.current?.contains(e.target) && cerrarTodo()
    const alPresionar = (e) => e.key === 'Escape' && cerrarTodo()
    document.addEventListener('pointerdown', alTocar)
    document.addEventListener('keydown', alPresionar)
    return () => {
      document.removeEventListener('pointerdown', alTocar)
      document.removeEventListener('keydown', alPresionar)
    }
  }, [abierto])

  return (
    <header ref={cabecera} className="sticky top-0 z-50 flex max-h-[calc(100dvh/var(--zoom,1))] flex-col border-b border-linea bg-crema">
      <div
        ref={barra}
        className="relative flex min-h-[90px] shrink-0 items-center justify-between gap-3 px-5 py-3 md:px-10 xl:px-20 [@media(max-height:500px)]:min-h-0 [@media(max-height:500px)]:py-1"
      >
        <Link to="/" className="flex flex-col gap-0.5 whitespace-nowrap">
          <span className="font-serif text-3xl leading-none text-carbon">CENIZA</span>
          <span className="text-xs font-semibold uppercase text-oro [@media(max-height:500px)]:hidden">Alta Cocina</span>
        </Link>

        <nav aria-label="Principal" className="hidden xl:block">
          <ul className="flex items-center gap-8">
            {enlaces.map((enlace) => (
              <li key={enlace.to}>
                <NavLink to={enlace.to} end={enlace.to === '/'} className={claseEnlace}>
                  {enlace.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1 sm:gap-3">
          {!enReserva && (
            <Button
              to="/reservar"
              variante="oscuro"
              className="mr-2 hidden rounded px-5 py-3 text-xs font-semibold desde-1400:inline-flex"
            >
              Reservar mesa privada
            </Button>
          )}
          <button
            type="button"
            onClick={() => alternar('accesibilidad')}
            aria-expanded={abierto === 'accesibilidad'}
            aria-controls="panel-accesibilidad"
            aria-label="Opciones de accesibilidad"
            title="Accesibilidad"
            className={`${claseIcono} ${abierto === 'accesibilidad' ? 'bg-carbon text-crema hover:bg-carbon' : ''}`}
          >
            <PersonStanding size={28} strokeWidth={2} aria-hidden="true" />
          </button>
          <Link
            to={usuario ? '/perfil' : '/login'}
            aria-label={usuario ? `Mi cuenta (${usuario.nombre_completo})` : 'Iniciar sesión'}
            title={usuario ? 'Mi cuenta' : 'Iniciar sesión'}
            className="flex shrink-0 items-center gap-2 rounded-full text-base text-carbon hover:opacity-80"
          >
            {usuario && (
              <span className="hidden font-semibold desde-1600:inline">
                {usuario.nombre_completo.split(' ')[0]}
              </span>
            )}
            <img src={iconoCuenta} alt="" width="40" height="40" className="size-10" />
          </Link>
          <button
            type="button"
            onClick={() => alternar('menu')}
            aria-expanded={menuAbierto}
            aria-controls="menu-movil"
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            className={`${claseIcono} flex-col gap-1.5 xl:hidden`}
          >
            <span className={`h-0.5 w-6 bg-carbon transition-transform ${menuAbierto ? 'translate-y-2 rotate-45' : ''}`} />
            <span className={`h-0.5 w-6 bg-carbon transition-opacity ${menuAbierto ? 'opacity-0' : ''}`} />
            <span className={`h-0.5 w-6 bg-carbon transition-transform ${menuAbierto ? '-translate-y-2 -rotate-45' : ''}`} />
          </button>
        </div>

        {abierto === 'accesibilidad' && <PanelAccesibilidad id="panel-accesibilidad" onCerrar={cerrar} />}
      </div>

      {menuAbierto && (
        <nav
          id="menu-movil"
          aria-label="Principal"
          className="min-h-0 overflow-y-auto overscroll-contain border-t border-linea px-5 pb-6 md:px-10 xl:hidden"
        >
          <ul className="flex flex-col">
            {enlaces.map((enlace) => (
              <li key={enlace.to} className="border-b border-linea">
                <NavLink
                  to={enlace.to}
                  end={enlace.to === '/'}
                  onClick={cerrar}
                  className={({ isActive }) =>
                    `block py-4 text-base ${isActive ? 'font-semibold text-carbon' : 'text-grafito'}`
                  }
                >
                  {enlace.label}
                </NavLink>
              </li>
            ))}
          </ul>
          {!enReserva && (
            <Button
              to="/reservar"
              variante="oscuro"
              onClick={cerrar}
              className="mt-6 w-full rounded px-5 py-4 text-sm font-semibold"
            >
              Reservar mesa privada
            </Button>
          )}
        </nav>
      )}
    </header>
  )
}
