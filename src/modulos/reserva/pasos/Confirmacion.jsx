import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import iconoCheckLeyenda from '../../../assets/icons/check-leyenda.svg'
import iconoCheckOro from '../../../assets/icons/check-oro.svg'
import iconoConfirmado from '../../../assets/icons/confirmado.svg'
import iconoDescargar from '../../../assets/icons/descargar.svg'
import Stepper from '../componentes/Stepper.jsx'
import Button from '../../../compartido/ui/Button.jsx'
import Eyebrow from '../../../compartido/ui/Eyebrow.jsx'
import Cargando from '../../../compartido/ui/Cargando.jsx'
import useReserva from '../useReserva.js'
import { enviarConfirmacionReserva, obtenerReserva } from '../../../datos/reservas.js'
import { descargarComprobante } from '../../mi-reserva/comprobante.js'
import { fechaLarga, personasTexto, soles } from '../../../compartido/fechas.js'
import { mascaraTelefono } from '../../../compartido/formularios/validaciones.js'
import Proximamente from '../../../compartido/layout/Proximamente.jsx'

export default function Confirmacion() {
  const { codigo } = useParams()
  const { reiniciar } = useReserva()
  // undefined = cargando · null = no existe · objeto = la reserva guardada en la base de datos.
  const [reserva, setReserva] = useState()
  const [errorCarga, setErrorCarga] = useState('')
  const [envio, setEnvio] = useState({ estado: 'inicial' })

  // La reserva ya quedó registrada: se descarta el borrador y se detiene el temporizador.
  // Se hace aquí y no en el paso de pago porque la navegación de React Router es una transición
  // y limpiar antes haría que la protección de pasos redirija de vuelta al paso 2.
  useEffect(() => {
    reiniciar()
  }, [reiniciar])

  useEffect(() => {
    let vigente = true
    obtenerReserva(codigo)
      .then((datos) => vigente && setReserva(datos))
      .catch((error) => {
        if (!vigente) return
        setReserva(null)
        if (!/No encontramos/.test(error.message)) setErrorCarga(error.message)
      })
    return () => {
      vigente = false
    }
  }, [codigo])

  if (reserva === undefined) return <Cargando texto="Cargando tu reserva…" />
  if (!reserva) {
    return <Proximamente titulo={errorCarga || 'No encontramos esta reserva'} etiqueta="Reserva no encontrada" />
  }

  const enviado = Boolean(reserva.comprobante?.enviado_correo)

  async function reenviar() {
    setEnvio({ estado: 'enviando' })
    try {
      setReserva(await enviarConfirmacionReserva(reserva.codigo_reserva))
      setEnvio({ estado: 'listo' })
    } catch (error) {
      setEnvio({ estado: 'error', mensaje: error.message })
    }
  }

  return (
    <>
      <Stepper actual={7} bloqueado />
      <section className="flex flex-col items-center gap-12 px-5 pt-12 pb-20 md:px-10 lg:px-[180px] lg:pt-16 lg:pb-[100px]">
        <div className="flex flex-col items-center gap-5 text-center">
          <img src={iconoConfirmado} alt="" width="80" height="80" />
          <div className="flex flex-col items-center gap-2">
            <h1 className="font-serif text-4xl text-carbon sm:text-6xl">¡Tu reserva está confirmada!</h1>
            <p className="flex items-center gap-2 text-base font-semibold text-oro">
              <img src={iconoCheckOro} alt="" width="16" height="16" />
              Paso 7 de 7 completado
            </p>
            <p className="text-lg text-grafito">Te esperamos para vivir una experiencia memorable en Ceniza Alta Cocina</p>
            <p className="text-base text-grafito opacity-70">Código de reserva: {reserva.codigo_reserva}</p>
          </div>
        </div>

        <article className="flex w-full max-w-[880px] flex-col gap-8 rounded-xl border border-linea bg-white p-6 sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Eyebrow>Código de reserva</Eyebrow>
              <p className="text-xl font-bold text-carbon">{reserva.codigo_reserva}</p>
              <p className="text-sm text-grafito opacity-70">Preséntalo al llegar al restaurante</p>
            </div>
            <span className="flex items-center gap-2 rounded-full bg-oro px-4 py-1.5 text-sm font-bold uppercase text-white">
              <img src={iconoCheckLeyenda} alt="" width="14" height="14" />
              Confirmada
            </span>
          </div>
          <hr className="border-linea" />
          <dl className="grid gap-6 sm:grid-cols-2 sm:gap-x-8">
            <div className="flex flex-col gap-1">
              <dt><Eyebrow>Ambiente</Eyebrow></dt>
              <dd className="font-serif text-xl text-carbon">{reserva.ambiente.nombre}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt><Eyebrow>Personas</Eyebrow></dt>
              <dd className="text-base font-semibold text-carbon">{personasTexto(reserva.numero_comensales)}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt><Eyebrow>Fecha y hora</Eyebrow></dt>
              <dd className="text-base font-semibold text-carbon">
                {fechaLarga(reserva.fecha)}
                <br />
                {reserva.hora} hrs
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt><Eyebrow>Garantía pagada</Eyebrow></dt>
              <dd className="font-serif text-xl text-oro">{soles(reserva.monto_garantia)}</dd>
            </div>
          </dl>
          <hr className="border-linea/70" />
          <div className="flex flex-col gap-2">
            <Eyebrow>Información del titular</Eyebrow>
            <p className="text-base font-semibold text-carbon">{reserva.contacto.nombre}</p>
            <p className="text-sm text-grafito">
              <span className="break-all">{reserva.contacto.correo}</span> •{' '}
              <span className="whitespace-nowrap">+51 {mascaraTelefono(reserva.contacto.telefono)}</span>
            </p>
          </div>
          <hr className="border-linea" />
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex max-w-[420px] flex-col gap-2" aria-live="polite">
              {envio.estado === 'error' ? (
                <p className="text-sm text-error">{envio.mensaje}</p>
              ) : enviado ? (
                <p className="text-sm text-grafito">
                  Te enviamos la confirmación y el comprobante en PDF a{' '}
                  <strong className="break-all text-carbon">{reserva.contacto.correo}</strong>. Si no lo ves, revisa la
                  carpeta de spam.
                </p>
              ) : (
                <p className="text-sm text-grafito">
                  No pudimos enviar el correo de confirmación. Puedes reenviarlo o descargar el comprobante aquí.
                </p>
              )}
              <button
                type="button"
                onClick={reenviar}
                disabled={envio.estado === 'enviando'}
                className="self-start text-sm font-semibold text-oro hover:underline disabled:opacity-60"
              >
                {envio.estado === 'enviando' ? 'Enviando…' : enviado ? '¿No te llegó? Reenviar correo' : 'Reenviar correo'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => descargarComprobante(reserva)}
              className="flex shrink-0 items-center gap-2 border border-linea px-6 py-3.5 text-xs font-bold uppercase text-grafito transition-colors hover:border-carbon hover:text-carbon"
            >
              <img src={iconoDescargar} alt="" width="14" height="14" />
              Descargar comprobante
            </button>
          </div>
        </article>

        <div className="flex w-full flex-col justify-center gap-4 sm:flex-row sm:gap-6">
          <Button to={`/mi-reserva/${reserva.codigo_reserva}`} variante="oscuro" className="rounded px-10 py-4 text-sm">
            Ver detalles de mi reserva
          </Button>
          <Button to="/" variante="contorno-oscuro" className="rounded px-10 py-4 text-sm">
            Volver al inicio
          </Button>
        </div>
      </section>
    </>
  )
}
