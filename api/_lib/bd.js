import postgres from 'postgres'
import { ErrorApi } from './errores.js'

// Conexión a PostgreSQL (Railway, o cualquier otro) con la URL de DATABASE_URL.
// Se crea una sola vez por instancia de la función y se reutiliza entre peticiones.
let cliente

export function bd() {
  if (!process.env.DATABASE_URL) {
    throw new ErrorApi('La base de datos no está configurada en el servidor (falta DATABASE_URL).', 503)
  }
  cliente ??= postgres(process.env.DATABASE_URL, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: 'prefer',
    onnotice: () => {},
  })
  return cliente
}
