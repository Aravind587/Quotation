/**
 * Standalone PDF export utility.
 * Uses jsPDF and html2canvas (both lazy-loaded) to capture a DOM element and
 * produce a multi-page A4 PDF.
 *
 * For Angular components and services, prefer injecting ExportService directly.
 */

export async function downloadQuotationPDF(
  elementId = 'quotation-printable',
  filename = 'quotation',
): Promise<void> {
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);

  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`[pdf-export] Element #${elementId} not found`);
    return;
  }

  const originalOverflow = element.style.overflow;
  const originalMaxH = element.style.maxHeight;
  element.style.overflow = 'visible';
  element.style.maxHeight = 'none';

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    element.style.overflow = originalOverflow;
    element.style.maxHeight = originalMaxH;

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const contentWidth = pageWidth - margin * 2;
    const scaledImgWidth = contentWidth;
    const scaledImgHeight = (canvas.height / canvas.width) * scaledImgWidth;
    const usablePageHeight = pageHeight - margin * 2;

    let yPosition = 0;
    let pageNum = 0;

    while (yPosition < scaledImgHeight) {
      if (pageNum > 0) pdf.addPage();
      pdf.addImage(imgData, 'PNG', margin, margin - yPosition, scaledImgWidth, scaledImgHeight);
      // Cover the bleed at the bottom of each page
      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, pageHeight - margin + 0.5, pageWidth, margin + 1, 'F');
      yPosition += usablePageHeight;
      pageNum++;
    }

    pdf.save(`${filename}.pdf`);
  } catch (err) {
    element.style.overflow = originalOverflow;
    element.style.maxHeight = originalMaxH;
    throw err;
  }
}

export function printQuotation(): void {
  window.print();
}
