import { useCallback, useEffect, useMemo, useState } from 'react'
import * as api from '../../datos/usuarios.js'
import { EVENTO_SESION_EXPIRADA, guardarSesion, leerSesion } from '../../datos/sesion.js'
import { AuthContext } from './useAuth.js'

// La sesión es un token firmado por el servidor (guardado en localStorage) más una copia del
// usuario para pintar la interfaz sin esperar; al cargar la página se refresca con la base de datos.
export default function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => leerSesion()?.usuario ?? null)

  const abrirSesion = useCallback(({ token, usuario: datos }) => {
    guardarSesion({ token, usuario: datos })
    setUsuario(datos)
    return datos
  }, [])

  const cerrarSesion = useCallback(() => {
    guardarSesion(null)
    setUsuario(null)
  }, [])

  useEffect(() => {
    // Si el servidor rechaza el token (vencido o inválido), se cierra la sesión en la interfaz.
    window.addEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion)
    const sesion = leerSesion()
    if (sesion) {
      api
        .usuarioActual()
        .then((datos) => abrirSesion({ token: sesion.token, usuario: datos }))
        .catch(() => {
          // Sin conexión: se mantiene la copia guardada. Si la sesión expiró, el evento ya la cerró.
        })
    }
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion)
  }, [abrirSesion, cerrarSesion])

  const iniciarSesion = useCallback(
    async (correo, password) => abrirSesion(await api.iniciarSesion(correo, password)),
    [abrirSesion],
  )

  // Crear la cuenta no inicia sesión: primero hay que verificar el correo (ver VerificarCorreo.jsx).
  const registrar = useCallback((datos) => api.registrarUsuario(datos), [])

  const verificarCorreo = useCallback(
    async (correo, codigo) => abrirSesion(await api.verificarCorreo(correo, codigo)),
    [abrirSesion],
  )

  const actualizarPerfil = useCallback(
    async (datos) => {
      const actualizado = await api.actualizarUsuario(datos)
      const sesion = leerSesion()
      if (sesion) guardarSesion({ ...sesion, usuario: actualizado })
      setUsuario(actualizado)
      return actualizado
    },
    [],
  )

  const valor = useMemo(
    () => ({ usuario, iniciarSesion, registrar, verificarCorreo, actualizarPerfil, cerrarSesion }),
    [usuario, iniciarSesion, registrar, verificarCorreo, actualizarPerfil, cerrarSesion],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
