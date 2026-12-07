import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  OCCURRENCE_TYPE_LABELS,
  type Collaborator,
  type Occurrence,
} from '../../shared/types.ts';
import {
  formatDateBR,
  formatDateTimeBR,
  formatMonthYearPT,
  toLocalMonthString,
} from '../../shared/validation.ts';

function formatOccurrenceType(occ: Occurrence): string {
  if (occ.type === 'outros' && occ.otherTypeDetail) {
    return `Outros: ${occ.otherTypeDetail}`;
  }
  return OCCURRENCE_TYPE_LABELS[occ.type] ?? occ.type;
}

export function generateOccurrencesPdf(
  collaborator: Collaborator,
  occurrences: Occurrence[],
  mode: 'download' | 'print' = 'download',
  monthKey = toLocalMonthString(new Date())
): void {
  const monthLabel = formatMonthYearPT(monthKey);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;

  // Header bar
  doc.setFillColor(15, 76, 129); // #0f4c81
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('REGISTRO DE OCORRÊNCIAS', marginX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Folha Mensal • ${monthLabel}`, marginX, 18.5);

  const emittedAt = formatDateTimeBR(new Date().toISOString());
  doc.text(`Emitido em: ${emittedAt}`, pageWidth - marginX, 18.5, { align: 'right' });

  // Collaborator info card
  const cardTop = 30;
  const cardHeight = 28;
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setFillColor(248, 250, 252); // slate-50
  doc.roundedRect(marginX, cardTop, contentWidth, cardHeight, 2, 2, 'FD');

  doc.setTextColor(71, 85, 105); // slate-600
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('NOME DO COLABORADOR', marginX + 4, cardTop + 6);
  doc.text('MATRÍCULA', marginX + contentWidth * 0.68, cardTop + 6);

  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(collaborator.fullName, marginX + 4, cardTop + 11.5, {
    maxWidth: contentWidth * 0.62,
  });
  doc.setFont('helvetica', 'bold');
  doc.text(collaborator.registrationNumber, marginX + contentWidth * 0.68, cardTop + 11.5);

  // Divider line inside card
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX + 4, cardTop + 15, pageWidth - marginX - 4, cardTop + 15);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('UNIDADE', marginX + 4, cardTop + 20);
  doc.text('FUNÇÃO / CARGO', marginX + contentWidth * 0.52, cardTop + 20);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(collaborator.unit, marginX + 4, cardTop + 25, {
    maxWidth: contentWidth * 0.45,
  });
  doc.text(collaborator.role, marginX + contentWidth * 0.52, cardTop + 25, {
    maxWidth: contentWidth * 0.44,
  });

  // Section heading for table
  const tableTitleY = cardTop + cardHeight + 9;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `Ocorrências Registradas — ${monthLabel} (${occurrences.length})`,
    marginX,
    tableTitleY
  );

  // Sort chronologically ascending for a clean printed report (or keep most recent first? Ascending is standard for printed logs, let's sort by occurrence_date ASC, registered_at ASC)
  const sorted = [...occurrences].sort((a, b) => {
    if (a.occurrenceDate !== b.occurrenceDate) {
      return a.occurrenceDate.localeCompare(b.occurrenceDate);
    }
    return a.registeredAt.localeCompare(b.registeredAt);
  });

  const rows =
    sorted.length > 0
      ? sorted.map((occ) => [
          formatDateBR(occ.occurrenceDate),
          formatOccurrenceType(occ),
          occ.description,
          formatDateTimeBR(occ.registeredAt),
        ])
      : [['—', '—', `Nenhuma ocorrência registrada em ${monthLabel}.`, '—']];

  autoTable(doc, {
    startY: tableTitleY + 3,
    margin: { left: marginX, right: marginX, bottom: 48 },
    head: [['Data da Ocorrência', 'Tipo de Ocorrência', 'Descrição', 'Data e Hora de Registro']],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 3,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 76, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 28, halign: 'center' },
      1: { cellWidth: 38 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 34, halign: 'center' },
    },
  });

  // Signatures section at bottom of the last page
  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
  const signatureBlockHeight = 36;
  let signatureY = pageHeight - 36;

  if (finalY + signatureBlockHeight > pageHeight - 16) {
    doc.addPage();
    signatureY = pageHeight - 36;
  }

  const lineWidth = (contentWidth - 18) / 2;
  const leftStart = marginX;
  const rightStart = marginX + lineWidth + 18;

  doc.setDrawColor(51, 65, 85); // slate-700
  doc.setLineWidth(0.35);

  // Two blank lines for physical signatures
  doc.line(leftStart, signatureY, leftStart + lineWidth, signatureY);
  doc.line(rightStart, signatureY, rightStart + lineWidth, signatureY);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Assinatura do Colaborador', leftStart + lineWidth / 2, signatureY + 5, {
    align: 'center',
  });
  doc.text('Assinatura do Gestor', rightStart + lineWidth / 2, signatureY + 5, {
    align: 'center',
  });

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(collaborator.fullName, leftStart + lineWidth / 2, signatureY + 9.5, {
    align: 'center',
    maxWidth: lineWidth,
  });

  // Footer with page numbers on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: 'right' }
    );
    doc.text(
      `Matrícula ${collaborator.registrationNumber} • ${collaborator.unit}`,
      marginX,
      pageHeight - 8
    );
  }

  const fileName = `ocorrencias-${collaborator.registrationNumber}-${monthKey}.pdf`;

  if (mode === 'print') {
    doc.autoPrint();
    const blobUrl = doc.output('bloburl');
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
  } else {
    doc.save(fileName);
  }
}
