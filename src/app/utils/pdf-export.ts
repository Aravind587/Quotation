/**
 * Standalone PDF export utility.
 * Captures quotation cover and multi-page A4 content using html2canvas + jsPDF
 * with row-safe and block-safe page breaks (zero sliced table rows or cards).
 */

async function waitForImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>(resolve => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
}

interface BreakMeasurements {
  renderedHeight: number;
  breakPositions: number[];
  forcedBreakPositions: number[];
  protectedRanges: Array<{ top: number; bottom: number }>;
}

function measureBreaks(root: HTMLElement): BreakMeasurements {
  const rootRect = root.getBoundingClientRect();
  const rootTop = rootRect.top;
  const renderedHeight = rootRect.height;

  const isVisible = (el: HTMLElement): boolean => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const rowBottoms = Array.from(root.querySelectorAll<HTMLElement>('tr'))
    .filter(row => !row.closest('thead') && isVisible(row))
    .map(row => row.getBoundingClientRect().bottom - rootTop);

  const listBottoms = Array.from(root.querySelectorAll<HTMLElement>('li'))
    .filter(isVisible)
    .map(li => li.getBoundingClientRect().bottom - rootTop);

  const blockBottoms = Array.from(root.querySelectorAll<HTMLElement>('.pdf-no-break, .no-print-break, .pdf-block-end'))
    .filter(isVisible)
    .map(el => el.getBoundingClientRect().bottom - rootTop);

  const breakPositions = Array.from(new Set([...rowBottoms, ...listBottoms, ...blockBottoms]))
    .filter(pos => pos > 0 && pos <= renderedHeight)
    .sort((a, b) => a - b);

  const forcedBreakPositions = Array.from(root.querySelectorAll<HTMLElement>('.pdf-force-break'))
    .filter(isVisible)
    .map(el => el.getBoundingClientRect().top - rootTop)
    .filter(pos => pos > 10 && pos < renderedHeight)
    .sort((a, b) => a - b);

  const rowRanges = Array.from(root.querySelectorAll<HTMLElement>('tr, li'))
    .filter(isVisible)
    .map(el => {
      const r = el.getBoundingClientRect();
      return { top: r.top - rootTop, bottom: r.bottom - rootTop };
    });

  const blockRanges = Array.from(root.querySelectorAll<HTMLElement>('.pdf-no-break, .no-print-break'))
    .filter(isVisible)
    .map(el => {
      const r = el.getBoundingClientRect();
      return { top: r.top - rootTop, bottom: r.bottom - rootTop };
    });

  // Never orphan a section header alone at the bottom of a page
  const headerRanges = Array.from(root.querySelectorAll<HTMLElement>('.pdf-section-hdr'))
    .filter(isVisible)
    .map(hdr => {
      const r = hdr.getBoundingClientRect();
      return {
        top: r.top - rootTop,
        bottom: Math.min(renderedHeight, r.bottom - rootTop + 88),
      };
    });

  const protectedRanges = [...rowRanges, ...blockRanges, ...headerRanges];

  return { renderedHeight, breakPositions, forcedBreakPositions, protectedRanges };
}

function computePageSlices(
  canvasHeight: number,
  maxSliceHeight: number,
  measurements: BreakMeasurements
): Array<{ start: number; end: number }> {
  const { renderedHeight, breakPositions, forcedBreakPositions, protectedRanges } = measurements;
  if (renderedHeight <= 0 || canvasHeight <= 0) return [];

  const pixelScaleY = canvasHeight / renderedHeight;
  const safeBreaks = breakPositions
    .map(p => p * pixelScaleY)
    .filter(p => p > 0 && p < canvasHeight);
  const forcedBreaks = forcedBreakPositions
    .map(p => p * pixelScaleY)
    .filter(p => p > 0 && p < canvasHeight);
  const protectedPx = protectedRanges.map(r => ({
    top: r.top * pixelScaleY,
    bottom: r.bottom * pixelScaleY,
  }));

  const isInsideProtected = (y: number): { top: number; bottom: number } | undefined =>
    protectedPx.find(r => y > r.top + 3 && y < r.bottom - 3);

  const slices: Array<{ start: number; end: number }> = [];
  let start = 0;
  const minSliceHeight = maxSliceHeight * 0.35;

  while (start < canvasHeight - 2) {
    let end = Math.min(start + maxSliceHeight, canvasHeight);

    const forced = forcedBreaks.find(fb => fb > start + 24 && fb <= end);
    if (forced !== undefined) {
      end = forced;
    } else if (end < canvasHeight) {
      // First look for a protected range that crosses `end`
      const crossing = isInsideProtected(end);
      if (crossing && crossing.top > start + minSliceHeight) {
        end = crossing.top;
      }

      // Snap to the latest clean break <= end that does not slice inside any protected block
      const cleanBreak = safeBreaks
        .filter(pos => pos > start + minSliceHeight && pos <= end && !isInsideProtected(pos))
        .pop();

      if (cleanBreak !== undefined) {
        end = cleanBreak;
      } else {
        const stillCrossing = isInsideProtected(end);
        if (stillCrossing && stillCrossing.top > start + 24) {
          end = stillCrossing.top;
        }
      }
    }

    const safeStart = Math.floor(start);
    const safeEnd = Math.min(Math.ceil(end), canvasHeight);
    if (safeEnd <= safeStart) break;
    slices.push({ start: safeStart, end: safeEnd });
    start = safeEnd;
  }

  return slices;
}

export async function downloadQuotationPDF(
  elementId = 'quotation-printable',
  filename = 'quotation',
  orientation: 'portrait' | 'landscape' = 'portrait',
  footerLeftText = '',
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

  await waitForImages(element);

  const originalElementStyle = element.getAttribute('style');
  const originalOverflowStyles = Array.from(element.querySelectorAll<HTMLElement>('.overflow-x-auto'))
    .map(child => ({ child, style: child.getAttribute('style') }));

  try {
    const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const coverEl = element.querySelector<HTMLElement>('.pdf-cover-page');
    const bodyEl = element.querySelector<HTMLElement>('.pdf-doc-body');

    // Mode 1: Dedicated Full-Bleed A4 Portrait Cover + Row-Safe Body Pages
    if (orientation === 'portrait' && coverEl && bodyEl) {
      const a4WidthPx = 794; // 210mm at 96dpi
      const a4HeightPx = Math.round((a4WidthPx * 297) / 210); // 1123px exact A4 portrait

      // 1) Capture Cover Page full-bleed
      const coverCanvas = await html2canvas(coverEl, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: a4WidthPx + 40,
        onclone: clonedDoc => {
          const clonedRoot = clonedDoc.getElementById(elementId);
          const clonedCover = clonedRoot?.querySelector<HTMLElement>('.pdf-cover-page');
          if (!clonedCover) return;
          if (clonedRoot) {
            Object.assign(clonedRoot.style, {
              width: `${a4WidthPx}px`,
              maxWidth: 'none',
              margin: '0',
              padding: '0',
              border: '0',
              borderRadius: '0',
              boxShadow: 'none',
            });
          }
          Object.assign(clonedCover.style, {
            width: `${a4WidthPx}px`,
            height: `${a4HeightPx}px`,
            minHeight: `${a4HeightPx}px`,
            maxHeight: `${a4HeightPx}px`,
            borderRadius: '0',
            boxShadow: 'none',
            overflow: 'hidden',
          });
        },
      });

      // 2) Capture Multi-Page Quotation Body
      let bodyMeasurements: BreakMeasurements = {
        renderedHeight: 0,
        breakPositions: [],
        forcedBreakPositions: [],
        protectedRanges: [],
      };
      const bodyCanvas = await html2canvas(bodyEl, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: a4WidthPx + 40,
        onclone: clonedDoc => {
          const clonedRoot = clonedDoc.getElementById(elementId);
          const clonedBody = clonedRoot?.querySelector<HTMLElement>('.pdf-doc-body');
          if (!clonedBody) return;
          if (clonedRoot) {
            Object.assign(clonedRoot.style, {
              width: `${a4WidthPx}px`,
              maxWidth: 'none',
              margin: '0',
              padding: '0',
              border: '0',
              borderRadius: '0',
              boxShadow: 'none',
            });
          }
          for (const box of Array.from(clonedBody.querySelectorAll<HTMLElement>('.overflow-x-auto'))) {
            box.style.overflow = 'visible';
          }
          Object.assign(clonedBody.style, {
            width: `${a4WidthPx}px`,
            maxWidth: 'none',
            margin: '0',
            padding: '12px 16px 24px 16px',
            boxShadow: 'none',
            borderRadius: '0',
            boxSizing: 'border-box',
          });
          bodyMeasurements = measureBreaks(clonedBody);
        },
      });

      const marginX = 8;
      const topMargin = 8;
      const bottomMargin = 13;
      const contentWidth = pageWidth - marginX * 2;
      const usablePageHeight = pageHeight - topMargin - bottomMargin;
      const maxSliceHeight = (bodyCanvas.width * usablePageHeight) / contentWidth;
      const bodySlices = computePageSlices(bodyCanvas.height, maxSliceHeight, bodyMeasurements);
      const totalPages = 1 + bodySlices.length;

      // Paint Page 1: Cover Sheet
      pdf.addImage(coverCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, pageWidth, pageHeight);

      // Paint Pages 2..N: Document Body Slices with Crisp Header/Footer Margins
      bodySlices.forEach((slice, index) => {
        pdf.addPage();
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = bodyCanvas.width;
        pageCanvas.height = slice.end - slice.start;
        const ctx = pageCanvas.getContext('2d');
        if (!ctx) throw new Error('Unable to create PDF body canvas');
        ctx.drawImage(
          bodyCanvas,
          0,
          slice.start,
          bodyCanvas.width,
          pageCanvas.height,
          0,
          0,
          bodyCanvas.width,
          pageCanvas.height
        );
        const sliceHeightMm = (pageCanvas.height / bodyCanvas.width) * contentWidth;
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', marginX, topMargin, contentWidth, sliceHeightMm);

        // Footer bar in bottom margin
        pdf.setDrawColor(214, 211, 209);
        pdf.setLineWidth(0.2);
        pdf.line(marginX, pageHeight - 9.5, pageWidth - marginX, pageHeight - 9.5);
        pdf.setFontSize(7.5);
        pdf.setTextColor(120, 113, 108);
        if (footerLeftText) {
          pdf.text(footerLeftText, marginX, pageHeight - 5.5);
        }
        pdf.text(`Page ${index + 2} of ${totalPages}`, pageWidth - marginX, pageHeight - 5.5, { align: 'right' });
      });

      pdf.save(`${filename}.pdf`);
      return;
    }

    // Mode 2: Landscape Excel BoQ / Generic Single-Container PDF Capture
    const margin = 10;
    const contentWidth = pageWidth - margin * 2;
    const renderWidth = Math.round((contentWidth / 25.4) * 96);

    element.style.overflow = 'visible';
    element.style.maxHeight = 'none';
    element.style.width = `${renderWidth}px`;
    element.style.maxWidth = 'none';
    element.style.margin = '0';
    element.style.padding = '0';
    element.style.border = '0';
    element.style.borderRadius = '0';
    element.style.boxShadow = 'none';
    element.style.boxSizing = 'border-box';
    for (const { child } of originalOverflowStyles) {
      child.style.overflow = 'visible';
    }

    let genericMeasurements: BreakMeasurements = {
      renderedHeight: 0,
      breakPositions: [],
      forcedBreakPositions: [],
      protectedRanges: [],
    };
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: renderWidth + 32,
      onclone: clonedDoc => {
        const clonedEl = clonedDoc.getElementById(elementId);
        if (!clonedEl) return;
        for (const table of Array.from(clonedEl.querySelectorAll<HTMLTableElement>('.boq-preview-table'))) {
          table.style.width = '100%';
          table.style.minWidth = '0';
          table.style.tableLayout = 'fixed';
          for (const cell of Array.from(table.querySelectorAll<HTMLElement>('th, td'))) {
            cell.style.width = 'auto';
            cell.style.fontSize = '7px';
            cell.style.whiteSpace = 'normal';
          }
        }
        genericMeasurements = measureBreaks(clonedEl);
      },
    });

    const usablePageHeight = pageHeight - margin * 2 - 4;
    const maxSliceHeight = (canvas.width * usablePageHeight) / contentWidth;
    const slices = computePageSlices(canvas.height, maxSliceHeight, genericMeasurements);

    slices.forEach((slice, idx) => {
      if (idx > 0) pdf.addPage();
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = slice.end - slice.start;
      const ctx = pageCanvas.getContext('2d');
      if (!ctx) throw new Error('Unable to create PDF page canvas');
      ctx.drawImage(canvas, 0, slice.start, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);
      const sliceHeightMm = (pageCanvas.height / canvas.width) * contentWidth;
      pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, contentWidth, sliceHeightMm);

      pdf.setFontSize(7.5);
      pdf.setTextColor(120, 113, 108);
      if (footerLeftText) {
        pdf.text(footerLeftText, margin, pageHeight - 4.5);
      }
      pdf.text(`Page ${idx + 1} of ${slices.length}`, pageWidth - margin, pageHeight - 4.5, { align: 'right' });
    });

    pdf.save(`${filename}.pdf`);
  } finally {
    if (originalElementStyle === null) element.removeAttribute('style');
    else element.setAttribute('style', originalElementStyle);
    for (const { child, style } of originalOverflowStyles) {
      if (style === null) child.removeAttribute('style');
      else child.setAttribute('style', style);
    }
  }
}

export function printQuotation(): void {
  window.print();
}
