// Sesión guardada en el navegador: el token firmado que entrega el servidor y una copia del
// usuario para pintar la interfaz al instante (se refresca con el servidor al cargar).
const CLAVE = 'ceniza-sesion'
export const EVENTO_SESION_EXPIRADA = 'ceniza:sesion-expirada'

export function leerSesion() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE))
    return sesion?.token && sesion?.usuario ? sesion : null
  } catch {
    return null
  }
}

export function guardarSesion(sesion) {
  try {
    if (sesion) localStorage.setItem(CLAVE, JSON.stringify(sesion))
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin almacenamiento (modo privado): la sesión dura hasta recargar la página.
  }
}

export const tokenActual = () => leerSesion()?.token ?? null
