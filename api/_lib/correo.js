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

export const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const saludo = (nombre) => (nombre ? `Hola, ${escapar(nombre.split(' ')[0])}:` : 'Hola:')

// Marco común de los correos: cabecera con la marca, contenido y pie. `contenido` ya es HTML.
function marco(contenido) {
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
          ${contenido}
        </td></tr>
        <tr><td style="border-top:1px solid #ebe6de;padding:16px 32px;font-size:13px;color:#4a4a4a;text-align:center">
          Ceniza – Alta Cocina de Origen · Av. Camino Real 1244, San Isidro, Lima<br>Proyecto académico (IHM)
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

const boton = (enlace, texto) =>
  `<p style="margin:0 0 24px;text-align:center"><a href="${escapar(enlace)}" style="display:inline-block;background:#151515;color:#faf8f5;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:4px">${texto}</a></p>`

function enviar({ para, asunto, texto, html, adjuntos }) {
  return obtenerTransporte().sendMail({
    from: process.env.CORREO_REMITENTE ?? `Ceniza <${process.env.SMTP_USER}>`,
    to: para,
    subject: asunto,
    text: texto,
    html,
    attachments: adjuntos,
  })
}

export function enviarCorreoVerificacion({ para, nombre, codigo, enlace }) {
  return enviar({
    para,
    asunto: `${codigo} es tu código de verificación de Ceniza`,
    texto: `${nombre ? `Hola, ${nombre}:` : 'Hola:'}\n\nTu código de verificación es ${codigo}. Vence en ${MINUTOS_VIGENCIA} minutos.\n\nTambién puedes abrir este enlace: ${enlace}\n\nSi no creaste una cuenta en Ceniza, ignora este mensaje.`,
    html: marco(`
          <p style="margin:0 0 16px">${saludo(nombre)}</p>
          <p style="margin:0 0 24px">Gracias por crear tu cuenta. Para activarla, ingresa este código en la página de verificación:</p>
          <div style="text-align:center;margin:0 0 24px">
            <span style="display:inline-block;font-size:36px;font-weight:bold;letter-spacing:10px;background:#f3efe8;border:1px solid #ebe6de;border-radius:8px;padding:14px 24px">${codigo}</span>
          </div>
          ${boton(enlace, 'Verificar mi correo')}
          <p style="margin:0 0 8px;font-size:15px;color:#4a4a4a">El código vence en ${MINUTOS_VIGENCIA} minutos. El botón funciona si lo abres en el mismo navegador donde te registraste; si no, escribe el código a mano.</p>
          <p style="margin:0 0 24px;font-size:15px;color:#4a4a4a">Si no creaste una cuenta en Ceniza, ignora este mensaje.</p>`),
  })
}

// `filas` es [[etiqueta, valor], …] en texto plano; `pdf` es el comprobante como Buffer.
export function enviarCorreoReserva({ para, nombre, codigo, filas, garantia, enlace, pdf }) {
  const tabla = filas
    .map(
      ([etiqueta, valor]) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #ebe6de;color:#4a4a4a;font-size:15px">${escapar(etiqueta)}</td><td style="padding:10px 0;border-bottom:1px solid #ebe6de;text-align:right;font-weight:bold;font-size:15px">${escapar(valor)}</td></tr>`,
    )
    .join('')
  return enviar({
    para,
    asunto: `Reserva confirmada ${codigo} · Ceniza`,
    texto: `${nombre ? `Hola, ${nombre}:` : 'Hola:'}\n\nTu reserva está confirmada.\n\n${filas
      .map(([e, v]) => `${e}: ${v}`)
      .join('\n')}\nGarantía pagada: ${garantia}\n\nAdjuntamos tu comprobante en PDF. Presenta el código ${codigo} al llegar.\n\nVer tu reserva: ${enlace}`,
    html: marco(`
          <p style="margin:0 0 16px">${saludo(nombre)}</p>
          <p style="margin:0 0 8px;font-family:Georgia,serif;font-size:28px;line-height:1.2">¡Tu reserva está confirmada!</p>
          <p style="margin:0 0 24px;color:#4a4a4a">Te esperamos para vivir una experiencia memorable. Presenta este código al llegar:</p>
          <div style="text-align:center;margin:0 0 24px">
            <span style="display:inline-block;font-size:26px;font-weight:bold;letter-spacing:3px;background:#f3efe8;border:1px solid #ebe6de;border-radius:8px;padding:12px 22px">${escapar(codigo)}</span>
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${tabla}</table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;background:#faf8f5;border:1px solid #ebe6de">
            <tr><td style="padding:16px;font-weight:bold">Garantía pagada</td><td style="padding:16px;text-align:right;font-family:Georgia,serif;font-size:24px;color:#c5a059">${escapar(garantia)}</td></tr>
          </table>
          ${boton(enlace, 'Ver mi reserva')}
          <p style="margin:0 0 8px;font-size:15px;color:#4a4a4a">Adjuntamos tu comprobante de garantía en PDF. El monto se descontará de tu cuenta final en el restaurante.</p>
          <p style="margin:0 0 24px;font-size:15px;color:#4a4a4a">La mesa se mantiene por 15 minutos de tolerancia.</p>`),
    adjuntos: [{ filename: `comprobante-${codigo}.pdf`, content: pdf, contentType: 'application/pdf' }],
  })
}
