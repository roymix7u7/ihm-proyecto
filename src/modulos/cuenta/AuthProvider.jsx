import { useCallback, useMemo, useState } from 'react'
import * as api from '../../datos/usuarios.js'
import { AuthContext } from './useAuth.js'

const CLAVE_SESION = 'ceniza-sesion'

function sesionGuardada() {
  try {
    const id = Number(localStorage.getItem(CLAVE_SESION))
    return id ? api.obtenerUsuario(id) : null
  } catch {
    return null
  }
}

function recordarSesion(id) {
  try {
    if (id) localStorage.setItem(CLAVE_SESION, String(id))
    else localStorage.removeItem(CLAVE_SESION)
  } catch {
    // Sin almacenamiento: la sesión dura hasta recargar la página.
  }
}

export default function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(sesionGuardada)

  const iniciarSesion = useCallback(async (correo, password) => {
    const datos = await api.iniciarSesion(correo, password)
    recordarSesion(datos.id)
    setUsuario(datos)
    return datos
  }, [])

  // Crear la cuenta no inicia sesión: primero hay que verificar el correo (ver VerificarCorreo.jsx).
  const registrar = useCallback((datos) => api.registrarUsuario(datos), [])

  const verificarCorreo = useCallback(async (correo, codigo) => {
    const verificado = await api.verificarCorreo(correo, codigo)
    recordarSesion(verificado.id)
    setUsuario(verificado)
    return verificado
  }, [])

  const actualizarPerfil = useCallback(
    async (datos) => {
      const actualizado = await api.actualizarUsuario(usuario.id, datos)
      setUsuario(actualizado)
      return actualizado
    },
    [usuario],
  )

  const cerrarSesion = useCallback(() => {
    recordarSesion(null)
    setUsuario(null)
  }, [])

  const valor = useMemo(
    () => ({ usuario, iniciarSesion, registrar, verificarCorreo, actualizarPerfil, cerrarSesion }),
    [usuario, iniciarSesion, registrar, verificarCorreo, actualizarPerfil, cerrarSesion],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
