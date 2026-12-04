import nodemailer from 'nodemailer'
import { MINUTOS_VIGENCIA } from './verificacion.js'

// Envío por SMTP. Por defecto usa Gmail con una "contraseña de aplicación":
//   SMTP_USER=cuenta@gmail.com  SMTP_PASS=xxxx xxxx xxxx xxxx
// Opcionales: SMTP_HOST, SMTP_PORT, CORREO_REMITENTE ("Ceniza <cuenta@gmail.com>").

export function smtpConfigurado() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS)
}

let transporte
function obtenerTransporte() {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT ?? 465)
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
      port: puerto,
      secure: puerto === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS.replace(/\s+/g, '') },
    })
  }
  return transporte
}

const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function plantilla({ nombre, codigo, enlace }) {
  const saludo = nombre ? `Hola, ${escapar(nombre.split(' ')[0])}:` : 'Hola:'
  return `<!DOCTYPE html>
<html lang="es">
<body style="margin:0;background:#faf8f5;font-family:Arial,Helvetica,sans-serif;color:#151515">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf8f5;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #ebe6de;border-radius:12px">
        <tr><td style="background:#151515;border-radius:12px 12px 0 0;padding:24px;text-align:center">
          <div style="font-family:Georgia,serif;font-size:30px;color:#faf8f5;letter-spacing:1px">Ceniza</div>
          <div style="font-size:12px;color:#c5a059;letter-spacing:3px;text-transform:uppercase;margin-top:4px">Alta cocina de origen</div>
        </td></tr>
        <tr><td style="padding:32px 32px 8px;font-size:17px;line-height:1.6">
          <p style="margin:0 0 16px">${saludo}</p>
          <p style="margin:0 0 24px">Gracias por crear tu cuenta. Para activarla, ingresa este código en la página de verificación:</p>
          <div style="text-align:center;margin:0 0 24px">
            <span style="display:inline-block;font-size:36px;font-weight:bold;letter-spacing:10px;background:#f3efe8;border:1px solid #ebe6de;border-radius:8px;padding:14px 24px">${codigo}</span>
          </div>
          <p style="margin:0 0 24px;text-align:center">
            <a href="${escapar(enlace)}" style="display:inline-block;background:#151515;color:#faf8f5;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:4px">Verificar mi correo</a>
          </p>
          <p style="margin:0 0 8px;font-size:15px;color:#4a4a4a">El código vence en ${MINUTOS_VIGENCIA} minutos. El botón funciona si lo abres en el mismo navegador donde te registraste; si no, escribe el código a mano.</p>
          <p style="margin:0 0 24px;font-size:15px;color:#4a4a4a">Si no creaste una cuenta en Ceniza, ignora este mensaje.</p>
        </td></tr>
        <tr><td style="border-top:1px solid #ebe6de;padding:16px 32px;font-size:13px;color:#4a4a4a;text-align:center">
          Ceniza – Alta Cocina de Origen · Proyecto académico (IHM)
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function enviarCorreoVerificacion({ para, nombre, codigo, enlace }) {
  await obtenerTransporte().sendMail({
    from: process.env.CORREO_REMITENTE ?? `Ceniza <${process.env.SMTP_USER}>`,
    to: para,
    subject: `${codigo} es tu código de verificación de Ceniza`,
    text: `${nombre ? `Hola, ${nombre}:` : 'Hola:'}\n\nTu código de verificación es ${codigo}. Vence en ${MINUTOS_VIGENCIA} minutos.\n\nTambién puedes abrir este enlace: ${enlace}\n\nSi no creaste una cuenta en Ceniza, ignora este mensaje.`,
    html: plantilla({ nombre, codigo, enlace }),
  })
}
