// Destino tras iniciar sesión o registrarse: solo se permite volver a rutas internas del sitio.
export function destinoSeguro(params, porDefecto = '/perfil') {
  const destino = params.get('redirect')
  return destino?.startsWith('/') && !destino.startsWith('//') ? destino : porDefecto
}

// Pantalla para ingresar el código enviado al correo; al verificar, continúa hacia `destino`.
export function rutaVerificacion(correo, destino) {
  const params = new URLSearchParams({ correo })
  if (destino && destino !== '/perfil') params.set('redirect', destino)
  return `/verificar-correo?${params}`
}
