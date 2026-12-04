import { enviarCorreoVerificacion, smtpConfigurado } from './_lib/correo.js'
import { correoValido, generarCodigo, normalizarCorreo } from './_lib/verificacion.js'

// POST /api/enviar-verificacion  { correo, nombre }  →  { token, expira }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' })

  const correo = normalizarCorreo(req.body?.correo)
  const nombre = typeof req.body?.nombre === 'string' ? req.body.nombre.trim().slice(0, 120) : ''
  if (!correoValido(correo)) return res.status(400).json({ error: 'El correo no es válido.' })

  const { codigo, expira, token } = generarCodigo(correo)
  const base = process.env.APP_URL ?? `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`
  const enlace = `${base.replace(/\/$/, '')}/verificar-correo?correo=${encodeURIComponent(correo)}&codigo=${codigo}`

  if (!smtpConfigurado()) {
    if (process.env.VERCEL) {
      return res.status(500).json({ error: 'El envío de correos no está configurado en el servidor.' })
    }
    // En desarrollo local sin credenciales SMTP, el código se muestra en la terminal de Vite.
    console.log(`\n[verificación] ${correo} → código ${codigo}\n${enlace.replace('https://', 'http://')}\n`)
    return res.status(200).json({ token, expira })
  }

  try {
    await enviarCorreoVerificacion({ para: correo, nombre, codigo, enlace })
  } catch (error) {
    console.error('[verificación] Error al enviar el correo:', error)
    return res.status(502).json({ error: 'No pudimos enviar el correo de verificación. Inténtalo en unos minutos.' })
  }
  return res.status(200).json({ token, expira })
}
