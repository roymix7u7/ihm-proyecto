import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// En Vercel, cada archivo de api/ es una función serverless. Este plugin las ejecuta también
// en `npm run dev` (con las variables de .env.local), para no necesitar `vercel dev`.
function apiLocal() {
  return {
    name: 'api-local',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ''))
      server.middlewares.use('/api', async (req, res, next) => {
        const nombre = req.url.split('?')[0].replace(/^\/|\/$/g, '')
        if (!/^[\w-]+$/.test(nombre)) return next()
        let modulo
        try {
          modulo = await server.ssrLoadModule(`/api/${nombre}.js`)
        } catch {
          return next()
        }
        res.status = (codigo) => {
          res.statusCode = codigo
          return res
        }
        res.json = (datos) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(datos))
        }
        try {
          let cuerpo = ''
          for await (const parte of req) cuerpo += parte
          req.body = cuerpo ? JSON.parse(cuerpo) : {}
        } catch {
          return res.status(400).json({ error: 'JSON inválido.' })
        }
        await modulo.default(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), apiLocal()],
})
