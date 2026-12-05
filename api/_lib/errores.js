// Error con un mensaje pensado para mostrarse al usuario, su código HTTP y datos extra
// que la interfaz usa (campos con error, tipo de rechazo, sesión vencida…).
export class ErrorApi extends Error {
  constructor(mensaje, estado = 400, extra = {}) {
    super(mensaje)
    this.estado = estado
    this.extra = extra
  }
}

const ERRORES_CONEXION = new Set(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', 'CONNECT_TIMEOUT', 'EAI_AGAIN'])

export function esErrorDeConexion(error) {
  return ERRORES_CONEXION.has(error?.code) || ERRORES_CONEXION.has(error?.errno)
}
