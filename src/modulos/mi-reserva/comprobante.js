import { fechaLarga, personasTexto, soles } from '../../compartido/fechas.js'

// Colores de los tokens del sitio (index.css), en RGB para jsPDF.
const CARBON = [21, 21, 21]
const GRAFITO = [74, 74, 74]
const ORO = [197, 160, 89]
const LINEA = [235, 230, 222]
const CREMA = [250, 248, 245]
const EXITO = [78, 124, 89]
const ERROR = [168, 56, 42]

// Genera el comprobante de garantía en PDF (A4). Lo usan el navegador (descarga) y la función
// serverless que lo adjunta al correo de confirmación (api/enviar-confirmacion.js), por eso no
// debe usar nada exclusivo del navegador.
// jsPDF se carga recién al pedir el comprobante para no pesar en la carga inicial.
export async function crearComprobante(reserva) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const ancho = doc.internal.pageSize.getWidth()
  const margen = 22
  const confirmada = reserva.estado === 'confirmada'

  const filas = [
    ['Código de reserva', reserva.codigo_reserva],
    ['N.° de comprobante', reserva.comprobante?.numero ?? '-'],
    ['Ambiente', reserva.ambiente.nombre],
    ['Fecha', fechaLarga(reserva.fecha)],
    ['Hora', `${reserva.hora} hrs`],
    ['Personas', personasTexto(reserva.numero_comensales)],
    ['Titular', reserva.contacto.nombre],
    ['Correo', reserva.contacto.correo],
    ['Método de pago', reserva.metodoPago?.nombre ?? '-'],
  ]

  doc.setProperties({ title: `Comprobante ${reserva.codigo_reserva}`, author: 'Ceniza – Alta Cocina de Origen' })

  // Encabezado oscuro con la marca.
  doc.setFillColor(...CARBON)
  doc.rect(0, 0, ancho, 46, 'F')
  doc.setFont('times', 'normal')
  doc.setFontSize(30)
  doc.setTextColor(...CREMA)
  doc.text('CENIZA', margen, 25)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...ORO)
  doc.text('ALTA COCINA DE ORIGEN', margen, 33)
  doc.setTextColor(...CREMA)
  doc.text('COMPROBANTE DE GARANTÍA', ancho - margen, 25, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.text(`Emitido el ${new Date().toLocaleDateString('es-PE', { timeZone: 'America/Lima' })}`, ancho - margen, 33, { align: 'right' })

  // Estado de la reserva.
  let y = 62
  const colorEstado = confirmada ? EXITO : ERROR
  doc.setDrawColor(...colorEstado)
  doc.setTextColor(...colorEstado)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  const estado = confirmada ? 'RESERVA CONFIRMADA' : 'RESERVA CANCELADA'
  doc.roundedRect(margen, y - 6, doc.getTextWidth(estado) + 10, 9, 1.5, 1.5, 'S')
  doc.text(estado, margen + 5, y)

  // Detalle.
  y += 16
  doc.setFontSize(11)
  for (const [etiqueta, valor] of filas) {
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...GRAFITO)
    doc.text(etiqueta, margen, y)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...CARBON)
    doc.text(String(valor), ancho - margen, y, { align: 'right', maxWidth: ancho - margen * 2 - 55 })
    doc.setDrawColor(...LINEA)
    doc.line(margen, y + 4.5, ancho - margen, y + 4.5)
    y += 12
  }

  // Total pagado.
  y += 4
  doc.setFillColor(...CREMA)
  doc.setDrawColor(...LINEA)
  doc.rect(margen, y, ancho - margen * 2, 22, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...CARBON)
  doc.text('Garantía pagada', margen + 8, y + 13.5)
  doc.setFont('times', 'normal')
  doc.setFontSize(22)
  doc.setTextColor(...ORO)
  doc.text(soles(reserva.monto_garantia), ancho - margen - 8, y + 14.5, { align: 'right' })

  // Notas y pie.
  y += 36
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...GRAFITO)
  const notas = [
    'Este monto se descontará de forma íntegra de su cuenta final de consumo en el restaurante.',
    'En caso de cancelaciones aplican los términos y condiciones de la reserva.',
    'Presente el código de reserva al llegar. La mesa se mantiene por 15 minutos de tolerancia.',
  ]
  for (const nota of notas) {
    const lineas = doc.splitTextToSize(`•  ${nota}`, ancho - margen * 2)
    doc.text(lineas, margen, y)
    y += lineas.length * 5 + 2
  }

  const alto = doc.internal.pageSize.getHeight()
  doc.setDrawColor(...LINEA)
  doc.line(margen, alto - 26, ancho - margen, alto - 26)
  doc.setFontSize(8.5)
  doc.text('Av. Camino Real 1244, San Isidro, Lima  ·  reservas@ceniza.pe  ·  +51 1 422 8990', ancho / 2, alto - 18, {
    align: 'center',
  })
  doc.setTextColor(...ORO)
  doc.text('Documento generado en modo demostración.', ancho / 2, alto - 12, { align: 'center' })

  return doc
}

export async function descargarComprobante(reserva) {
  const doc = await crearComprobante(reserva)
  doc.save(`comprobante-${reserva.codigo_reserva}.pdf`)
}
