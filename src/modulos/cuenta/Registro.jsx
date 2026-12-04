import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import EncabezadoCuenta from './EncabezadoCuenta.jsx'
import AvisoValidacion from '../../compartido/formularios/AvisoValidacion.jsx'
import Button from '../../compartido/ui/Button.jsx'
import Campo, { claseEntrada } from '../../compartido/formularios/Campo.jsx'
import Casilla from '../../compartido/formularios/Casilla.jsx'
import EntradaContrasena from '../../compartido/formularios/EntradaContrasena.jsx'
import { CoincidenciaContrasena, RequisitosContrasena } from '../../compartido/formularios/IndicadoresContrasena.jsx'
import Selector from '../../compartido/formularios/Selector.jsx'
import useAuth from './useAuth.js'
import useFormulario from '../../compartido/formularios/useFormulario.js'
import { enviarCodigoVerificacion } from '../../datos/usuarios.js'
import { destinoSeguro, rutaVerificacion } from './destinoSeguro.js'
import * as v from '../../compartido/formularios/validaciones.js'

const inicial = {
  nombre_completo: '',
  tipo_documento: 'DNI',
  numero_documento: '',
  correo: '',
  telefono: '',
  password: '',
  confirmacion: '',
}

const opcionesDocumento = Object.entries(v.TIPOS_DOCUMENTO).map(([valor, { etiqueta }]) => ({ valor, etiqueta }))

export default function Registro() {
  const { usuario, registrar } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [verContrasena, setVerContrasena] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState('')
  const [cargando, setCargando] = useState(false)

  const reglas = useMemo(
    () => ({
      nombre_completo: v.nombreCompleto,
      numero_documento: (valor, todos) => v.documento(valor, todos.tipo_documento),
      correo: v.correo,
      telefono: v.telefono,
      password: v.contrasena,
      confirmacion: (valor, todos) => v.confirmarContrasena(valor, todos.password),
    }),
    [],
  )
  const { valores, errores, tocados, intentoEnviar, cambiar, setErrores, setValores, validar, props } =
    useFormulario(inicial, reglas)
  const contrasenaValida = v.requisitosCumplidos(valores.password)
  const coinciden = Boolean(valores.confirmacion) && valores.confirmacion === valores.password
  const confirmacionInvalida = valores.confirmacion
    ? !coinciden && Boolean(tocados.confirmacion || intentoEnviar)
    : Boolean(errores.confirmacion)
  const destino = destinoSeguro(params)

  if (usuario && !cargando) return <Navigate to={destino} replace />

  async function enviar(e) {
    e.preventDefault()
    setErrorGeneral('')
    if (!validar()) return
    setCargando(true)
    try {
      const nuevo = await registrar(valores)
      // La cuenta ya existe: si el correo falla, en la pantalla de verificación se puede reenviar.
      let errorEnvio = ''
      try {
        await enviarCodigoVerificacion(nuevo.correo)
      } catch (error) {
        errorEnvio = error.message
      }
      navigate(rutaVerificacion(nuevo.correo, destino), { replace: true, state: { errorEnvio } })
    } catch (error) {
      setErrorGeneral(error.message)
      if (error.campos) setErrores(error.campos)
      setCargando(false)
    }
  }

  // Al cambiar el tipo, el número se ajusta al nuevo formato y su error se vuelve a evaluar.
  function cambiarTipoDocumento(tipo) {
    const numero = v.limpiarDocumento(valores.numero_documento, tipo)
    setValores({ ...valores, tipo_documento: tipo, numero_documento: numero })
    if (errores.numero_documento || intentoEnviar) {
      const { numero_documento: _anterior, ...resto } = errores
      const error = v.documento(numero, tipo)
      setErrores(error ? { ...resto, numero_documento: error } : resto)
    }
  }

  const tipoDocumento = v.TIPOS_DOCUMENTO[valores.tipo_documento]
  const hayErrores = intentoEnviar && Object.keys(errores).length > 0

  return (
    <section className="flex flex-col items-center gap-7 px-5 pt-10 pb-12 md:px-10">
      <EncabezadoCuenta titulo="Crea tu cuenta" descripcion="Regístrate una vez y reserva tu mesa en pocos pasos." />
      <form
        onSubmit={enviar}
        noValidate
        className="flex w-full max-w-[720px] flex-col gap-5 rounded-xl border border-linea bg-white p-6 sm:p-9"
      >
        <Campo id="nombre_completo" etiqueta="Nombre completo" obligatorio error={errores.nombre_completo}>
          <input {...props('nombre_completo')} autoComplete="name" placeholder="Nombres y apellidos" className={claseEntrada} />
        </Campo>
        <div className="grid gap-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Campo id="tipo_documento" etiqueta="Tipo de documento" obligatorio>
            <Selector
              id="tipo_documento"
              name="tipo_documento"
              value={valores.tipo_documento}
              onChange={(e) => cambiarTipoDocumento(e.target.value)}
              opciones={opcionesDocumento}
            />
          </Campo>
          <Campo
            id="numero_documento"
            etiqueta="Número de documento"
            obligatorio
            error={errores.numero_documento}
            ayuda={tipoDocumento.ayuda}
          >
            <input
              {...props('numero_documento')}
              onChange={(e) => cambiar('numero_documento', v.limpiarDocumento(e.target.value, valores.tipo_documento))}
              inputMode={valores.tipo_documento === 'PASAPORTE' ? 'text' : 'numeric'}
              autoCapitalize="characters"
              placeholder={tipoDocumento.ayuda}
              className={claseEntrada}
            />
          </Campo>
        </div>
        <Campo id="correo" etiqueta="Correo electrónico" obligatorio error={errores.correo}>
          <input {...props('correo')} type="email" autoComplete="email" placeholder="nombre@correo.com" className={claseEntrada} />
        </Campo>
        <Campo id="telefono" etiqueta="Teléfono" obligatorio error={errores.telefono}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base text-grafito/60">+51</span>
            <input
              {...props('telefono')}
              onChange={(e) => cambiar('telefono', v.mascaraTelefono(e.target.value))}
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="Ingresa tu número de teléfono"
              className={`${claseEntrada} pl-[4.25rem]`}
            />
          </div>
        </Campo>
        {/* La lista de requisitos reemplaza al mensaje de error: muestra en rojo lo que falta. */}
        <Campo id="password" etiqueta="Contraseña" obligatorio>
          <EntradaContrasena
            {...props('password')}
            aria-invalid={errores.password ? true : undefined}
            aria-describedby="password-requisitos"
            valido={contrasenaValida}
            visible={verContrasena}
            onAlternar={() => setVerContrasena(!verContrasena)}
            autoComplete="new-password"
          />
          <RequisitosContrasena
            id="password-requisitos"
            valor={valores.password}
            mostrarFallos={Boolean(tocados.password || intentoEnviar)}
          />
        </Campo>
        {/* Con la confirmación vacía se usa el error normal ("Repite tu contraseña"); al escribir,
            el indicador avisa en vivo si coincide. */}
        <Campo
          id="confirmacion"
          etiqueta="Confirmar contraseña"
          obligatorio
          error={valores.confirmacion ? '' : errores.confirmacion}
        >
          <EntradaContrasena
            {...props('confirmacion')}
            aria-invalid={confirmacionInvalida ? true : undefined}
            aria-describedby={valores.confirmacion ? 'confirmacion-estado' : props('confirmacion')['aria-describedby']}
            valido={coinciden}
            visible={verContrasena}
            onAlternar={() => setVerContrasena(!verContrasena)}
            autoComplete="new-password"
          />
          <CoincidenciaContrasena
            id="confirmacion-estado"
            valor={valores.confirmacion}
            original={valores.password}
            mostrarFallos={Boolean(tocados.confirmacion || intentoEnviar)}
          />
        </Campo>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Casilla id="mostrar-contrasena" checked={verContrasena} onChange={setVerContrasena}>
            Mostrar contraseña
          </Casilla>
          <Link
            to={`/login${params.get('redirect') ? `?redirect=${encodeURIComponent(destino)}` : ''}`}
            className="text-sm font-semibold text-oro hover:underline"
          >
            ¿Ya tienes cuenta? Inicia sesión
          </Link>
        </div>
        <AvisoValidacion>{errorGeneral || (hayErrores && 'Revisa los campos marcados para crear tu cuenta.')}</AvisoValidacion>
        <Button type="submit" variante="oscuro" disabled={cargando} className="min-h-14 w-full rounded text-sm">
          {cargando ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
        <p className="text-center text-sm text-grafito">
          🔒 Usamos tus datos solo para gestionar tus reservas. Al registrarte aceptas nuestros términos y política de
          privacidad.
        </p>
      </form>
    </section>
  )
}
