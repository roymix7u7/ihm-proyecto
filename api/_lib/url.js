// Dirección pública del sitio, para los enlaces de los correos.
export function urlBase(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '')
  const protocolo = String(req.headers['x-forwarded-proto'] ?? (process.env.VERCEL ? 'https' : 'http')).split(',')[0]
  return `${protocolo}://${req.headers['x-forwarded-host'] ?? req.headers.host}`
}
