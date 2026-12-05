// Ejecuta los scripts SQL de bd/ contra la base de DATABASE_URL (.env.local o variable de entorno).
//   npm run bd:crear       crea las tablas y los datos iniciales (no borra nada)
//   npm run bd:reiniciar   BORRA todas las tablas y las vuelve a crear con los datos iniciales
import { readFileSync } from 'node:fs'
import postgres from 'postgres'
import { loadEnv } from 'vite'

const accion = process.argv[2]
if (!['crear', 'reiniciar'].includes(accion)) {
  console.error('Uso: node scripts/bd.mjs crear | reiniciar')
  process.exit(1)
}

const url = process.env.DATABASE_URL || loadEnv('development', process.cwd(), '').DATABASE_URL
if (!url) {
  console.error('Falta DATABASE_URL. Pega la conexión de PostgreSQL en .env.local (ver README).')
  process.exit(1)
}

const sql = postgres(url, { max: 1, ssl: 'prefer', onnotice: () => {} })
const leerSql = (archivo) => readFileSync(new URL(`../bd/${archivo}`, import.meta.url), 'utf8')

try {
  if (accion === 'reiniciar') {
    await sql.unsafe(leerSql('reiniciar.sql'))
    console.log('Tablas borradas.')
  }
  await sql.unsafe(leerSql('esquema.sql'))
  const [conteo] = await sql`
    SELECT (SELECT count(*) FROM usuarios)::int AS usuarios, (SELECT count(*) FROM reservas)::int AS reservas,
           (SELECT count(*) FROM pagos)::int AS pagos, (SELECT count(*) FROM comprobantes)::int AS comprobantes`
  console.log('Base de datos lista:', conteo)
} catch (error) {
  console.error('No se pudo ejecutar el SQL:', error.message)
  process.exitCode = 1
} finally {
  await sql.end()
}
