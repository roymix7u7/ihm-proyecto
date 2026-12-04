// Dirección pública del sitio, para los enlaces de los correos.
export function urlBase(req) {
  const base = process.env.APP_URL ?? `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`
  return base.replace(/\/$/, '')
}
