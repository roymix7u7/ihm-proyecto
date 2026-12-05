import { ErrorApi, esErrorDeConexion } from './_lib/errores.js'
import * as reservas from './_lib/reservas.js'
import { usuarioDelToken } from './_lib/sesion.js'
import { urlBase } from './_lib/url.js'
import * as usuarios from './_lib/usuarios.js'

// Único punto de entrada del backend: POST /api/datos  { accion, datos }
// Las acciones privadas exigen el encabezado  Authorization: Bearer <token de sesión>.
const acciones = {
  // Públicas
  registrar: { publica: true, ejecutar: usuarios.registrar },
  iniciarSesion: { publica: true, ejecutar: usuarios.iniciarSesion },
  enviarCodigo: { publica: true, ejecutar: usuarios.enviarCodigo },
  verificarCodigo: { publica: true, ejecutar: usuarios.verificarCodigo },
  ocupacion: { publica: true, ejecutar: reservas.ocupacion },
  // Con sesión
  usuarioActual: { ejecutar: usuarios.usuarioActual },
  actualizarUsuario: { ejecutar: usuarios.actualizarUsuario },
  reservas: { ejecutar: reservas.listar },
  reserva: { ejecutar: reservas.obtener },
  pagar: { ejecutar: reservas.pagar },
  cancelar: { ejecutar: reservas.cancelar },
  reprogramar: { ejecutar: reservas.reprogramar },
  reenviarConfirmacion: { ejecutar: reservas.reenviarConfirmacion },
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' })

  const { accion, datos } = req.body ?? {}
  const definicion = Object.hasOwn(acciones, accion) ? acciones[accion] : null
  if (!definicion) return res.status(400).json({ error: 'Acción desconocida.' })

  const usuarioId = usuarioDelToken(String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, ''))
  if (!definicion.publica && !usuarioId) {
    return res.status(401).json({ error: 'Tu sesión expiró. Inicia sesión otra vez.', sesionExpirada: true })
  }

  try {
    const resultado = await definicion.ejecutar(datos ?? {}, { usuarioId, base: urlBase(req) })
    return res.status(200).json(resultado ?? {})
  } catch (error) {
    if (error instanceof ErrorApi) return res.status(error.estado).json({ error: error.message, ...error.extra })
    console.error(`[datos] ${accion}:`, error)
    if (esErrorDeConexion(error)) {
      return res.status(503).json({ error: 'No pudimos conectarnos con la base de datos. Inténtalo en unos minutos.' })
    }
    return res.status(500).json({ error: 'Ocurrió un error en el servidor. Inténtalo de nuevo.' })
  }
}
