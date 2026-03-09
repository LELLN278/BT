// Geração de PDF unificada para index e admin
function buildPDF(f) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 18;
  let y = 0;

  // normaliza tecnicas (index usa f.tecnicas, admin usa f.tecnica)
  const tecnicas = f.tecnicas || f.tecnica || [];
  const tecnicasStr = Array.isArray(tecnicas) ? tecnicas.join(' · ') : tecnicas;

  doc.setFillColor(10, 10, 10);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(201, 168, 76);
  doc.rect(0, 0, 210, 1.5, 'F');

  y = 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(201, 168, 76);
  doc.text("BARTENDER'S MEET", W / 2, y, { align: 'center' });

  y += 7;
  doc.setFontSize(10);
  doc.setTextColor(180, 180, 180);
  doc.setFont('helvetica', 'normal');
  doc.text('FICHA TÉCNICA DIGITAL', W / 2, y, { align: 'center' });

  y += 6;
  doc.setDrawColor(201, 168, 76);
  doc.setLineWidth(0.4);
  doc.line(M, y, W - M, y);

  y += 10; pdfSection(doc, 'IDENTIFICAÇÃO', M, y);
  y += 8;  pdfRow(doc, 'Competidor(a)', f.competidor, M, y);
  y += 8;  pdfRow(doc, 'Nome do Drink', f.drink, M, y);

  y += 14; pdfSection(doc, 'INGREDIENTES', M, y);
  y += 8;
  const ings = Array.isArray(f.ingredientes) ? f.ingredientes : [];
  ings.forEach((ing, i) => {
    pdfRow(doc, `${i + 1}.`, `${ing.ml} ml — ${ing.nome}`, M, y);
    y += 8;
  });

  y += 4; pdfSection(doc, 'EXECUÇÃO', M, y);
  y += 8; pdfRow(doc, 'Copo', f.copo, M, y);
  y += 8; pdfRow(doc, 'Técnica', tecnicasStr, M, y);
  y += 8; pdfRow(doc, 'Coagem', f.coagem, M, y);

  y += 14; pdfSection(doc, 'MODO DE PREPARO', M, y);
  y += 8;
  doc.setFontSize(10);
  doc.setTextColor(230, 230, 230);
  doc.setFont('helvetica', 'normal');
  const lines = doc.splitTextToSize(f.preparo, W - M * 2);
  doc.text(lines, M, y);
  y += lines.length * 5.5;

  y = Math.max(y + 10, 256);

  if (f.codigo) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(201, 168, 76);
    doc.text(f.codigo, W / 2, y, { align: 'center' });
    y += 8;
  }

  doc.setDrawColor(201, 168, 76);
  doc.line(M, y, W - M, y);
  y += 6;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text("Bartender's Meet — Ficha Técnica Digital", W / 2, y, { align: 'center' });

  return doc;
}

function pdfSection(doc, text, x, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(201, 168, 76);
  doc.text(text, x, y);
}

function pdfRow(doc, label, value, x, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(140, 140, 140);
  doc.text(label + ':', x, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(240, 240, 240);
  doc.text(String(value), x + doc.getTextWidth(label + ':') + 4, y);
}
