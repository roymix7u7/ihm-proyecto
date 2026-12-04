// Llamadas a las funciones serverless de api/ (Vercel). Es lo único que no está simulado:
// se usa para enviar correos.
export async function llamarApi(ruta, cuerpo) {
  let respuesta
  try {
    respuesta = await fetch(`/api/${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    })
  } catch {
    throw new Error('No pudimos conectarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }
  const datos = await respuesta.json().catch(() => ({}))
  if (!respuesta.ok) throw new Error(datos.error ?? 'Ocurrió un error en el servidor. Inténtalo de nuevo.')
  return datos
}
