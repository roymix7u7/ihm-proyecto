import { MailCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { twMerge } from 'tailwind-merge'
import EncabezadoCuenta from './EncabezadoCuenta.jsx'
import AvisoValidacion from '../../compartido/formularios/AvisoValidacion.jsx'
import Button from '../../compartido/ui/Button.jsx'
import Campo, { claseEntrada } from '../../compartido/formularios/Campo.jsx'
import useAuth from './useAuth.js'
import { enviarCodigoVerificacion } from '../../datos/usuarios.js'
import { destinoSeguro } from './destinoSeguro.js'

const SEGUNDOS_REENVIO = 60

// Paso posterior al registro: el usuario escribe el código de 6 dígitos que le llegó por correo
// (o llega aquí desde el botón del correo, con el código ya en la URL).
export default function VerificarCorreo() {
  const { usuario, verificarCorreo } = useAuth()
  const [params] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const correo = params.get('correo') ?? ''
  const codigoUrl = (params.get('codigo') ?? '').replace(/\D/g, '').slice(0, 6)
  const destino = destinoSeguro(params)

  const [codigo, setCodigo] = useState(codigoUrl)
  const [error, setError] = useState(state?.errorEnvio ?? '')
  const [exito, setExito] = useState('')
  const [cargando, setCargando] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  // Si se acaba de enviar un código, se espera un minuto antes de permitir otro.
  const [espera, setEspera] = useState(codigoUrl || state?.errorEnvio ? 0 : SEGUNDOS_REENVIO)
  const autoEnviado = useRef(false)

  useEffect(() => {
    if (espera <= 0) return undefined
    const id = setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [espera])

  async function verificar(valor) {
    setError('')
    setExito('')
    if (!/^\d{6}$/.test(valor)) {
      setError('Ingresa los 6 dígitos del código que te enviamos.')
      return
    }
    setCargando(true)
    try {
      await verificarCorreo(correo, valor)
      navigate(destino, { replace: true })
    } catch (e) {
      setError(e.message)
      setCargando(false)
    }
  }

  // Al abrir el enlace del correo, el código viene en la URL y se verifica automáticamente.
  useEffect(() => {
    if (codigoUrl.length === 6 && !autoEnviado.current) {
      autoEnviado.current = true
      verificar(codigoUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar
  }, [])

  async function reenviar() {
    setError('')
    setExito('')
    setReenviando(true)
    try {
      await enviarCodigoVerificacion(correo)
      setCodigo('')
      setExito(`Te enviamos un nuevo código a ${correo}. Revisa también tu carpeta de spam.`)
      setEspera(SEGUNDOS_REENVIO)
    } catch (e) {
      setError(e.message)
    }
    setReenviando(false)
  }

  if (!correo) return <Navigate to="/registro" replace />
  if (usuario && !cargando) return <Navigate to={destino} replace />

  return (
    <section className="flex flex-col items-center gap-7 px-5 pt-10 pb-12 md:px-10">
      <EncabezadoCuenta
        titulo="Verifica tu correo"
        descripcion="Es el último paso para activar tu cuenta y empezar a reservar."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          verificar(codigo)
        }}
        noValidate
        className="flex w-full max-w-[720px] flex-col gap-5 rounded-xl border border-linea bg-white p-6 sm:p-9"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <MailCheck size={44} className="text-oro" aria-hidden="true" />
          {state?.aviso && <p className="text-base font-semibold text-carbon">{state.aviso}</p>}
          <p className="text-base text-grafito">
            Enviamos un código de 6 dígitos a <strong className="break-all text-carbon">{correo}</strong>. Escríbelo aquí o
            pulsa el botón del correo. Si no lo ves, revisa la carpeta de spam.
          </p>
        </div>
        <Campo id="codigo" etiqueta="Código de verificación" obligatorio>
          <input
            id="codigo"
            name="codigo"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            aria-invalid={error ? true : undefined}
            className={twMerge(claseEntrada, 'text-center font-bold text-3xl tracking-[0.4em]')}
          />
        </Campo>
        <AvisoValidacion>{error}</AvisoValidacion>
        <AvisoValidacion tipo="exito">{exito}</AvisoValidacion>
        <Button type="submit" variante="oscuro" disabled={cargando} className="min-h-14 w-full rounded text-sm">
          {cargando ? 'Verificando…' : 'Verificar y continuar'}
        </Button>
        <p className="text-center text-sm text-grafito">
          ¿No te llegó?{' '}
          {espera > 0 ? (
            <span>Podrás pedir otro código en {espera} s.</span>
          ) : (
            <button
              type="button"
              onClick={reenviar}
              disabled={reenviando}
              className="font-semibold text-oro hover:underline disabled:opacity-60"
            >
              {reenviando ? 'Enviando…' : 'Reenviar código'}
            </button>
          )}
        </p>
      </form>
      <p className="text-base text-grafito">
        <Link to="/login" className="underline-offset-2 hover:text-carbon hover:underline">
          Volver a iniciar sesión
        </Link>
      </p>
    </section>
  )
}
