import { normalizarCorreo, revisarCodigo } from './_lib/verificacion.js'

// POST /api/verificar-codigo  { correo, codigo, token }  →  { ok: true } | 400 { error }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' })

  const correo = normalizarCorreo(req.body?.correo)
  const codigo = String(req.body?.codigo ?? '').replace(/\D/g, '')
  const error = revisarCodigo(correo, codigo, req.body?.token)
  if (error) return res.status(400).json({ error })
  return res.status(200).json({ ok: true })
}
