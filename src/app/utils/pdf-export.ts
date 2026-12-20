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
  orientation: 'portrait' | 'landscape' = 'landscape',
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

  const originalElementStyle = element.getAttribute('style');
  const originalOverflowStyles = Array.from(element.querySelectorAll<HTMLElement>('.overflow-x-auto'))
    .map(child => ({ child, style: child.getAttribute('style') }));

  try {
    const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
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

    let breakPositions: number[] = [];
    let forcedBreakPositions: number[] = [];
    let protectedRanges: Array<{ top: number; bottom: number }> = [];
    let coverRanges: Array<{ top: number; bottom: number }> = [];
    let renderedHeight = 0;
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: renderWidth + 32,
      onclone: clonedDocument => {
        const clonedElement = clonedDocument.getElementById(elementId);
        if (!clonedElement) {
          throw new Error(`Element #${elementId} missing from PDF render`);
        }

        const documentHeader = clonedElement.querySelector<HTMLElement>('.pdf-document-header');
        if (documentHeader) documentHeader.style.display = 'none';
        const sectionDivider = clonedElement.querySelector<HTMLElement>('.pdf-section-divider');
        if (sectionDivider) sectionDivider.style.display = 'none';

        for (const cover of Array.from(clonedElement.querySelectorAll<HTMLElement>('.pdf-scope-start'))) {
          const overlay = cover.querySelector<HTMLElement>('.pdf-cover-overlay');
          const imageContainer = cover.querySelector<HTMLElement>('.pdf-cover-image');
          const image = cover.querySelector<HTMLImageElement>('.pdf-cover-image-element');
          const title = overlay?.querySelector<HTMLElement>('.pdf-cover-title');
          const documentCover = cover.classList.contains('pdf-document-cover');
          if (!overlay || !title || (!documentCover && (!imageContainer || !image))) {
            throw new Error('Scope cover is missing its title or image');
          }

          Object.assign(cover.style, {
            display: 'block',
            position: 'relative',
            width: '100%',
            height: '190mm',
            overflow: 'hidden',
          });
          Object.assign(overlay.style, {
            position: 'absolute',
            top: '0',
            right: '0',
            bottom: '0',
            left: '0',
            zIndex: '2',
            width: '100%',
            height: '100%',
            padding: '32px',
            background: documentCover
              ? 'linear-gradient(135deg, rgba(28,25,23,0.98), rgba(68,64,60,0.96))'
              : 'rgba(0,0,0,0.45)',
          });
          if (imageContainer && image) {
            Object.assign(imageContainer.style, {
              position: 'absolute',
              top: '0',
              right: '0',
              bottom: '0',
              left: '0',
              zIndex: '1',
              width: '100%',
              height: '100%',
              padding: '0',
            });
            Object.assign(image.style, {
              display: 'block',
              width: '100%',
              height: '100%',
              maxWidth: 'none',
              maxHeight: 'none',
              objectFit: 'cover',
            });
          }
          Object.assign(title.style, {
            fontSize: '48px',
            letterSpacing: '4px',
            textShadow: '0 2px 12px rgba(0,0,0,0.6)',
          });
        }

        const rootTop = clonedElement.getBoundingClientRect().top;
        renderedHeight = clonedElement.getBoundingClientRect().height;
        breakPositions = Array.from(clonedElement.querySelectorAll('tr'))
          .filter(row => !row.closest('thead') && !/subsection/i.test(row.textContent || ''))
          .map(row => row.getBoundingClientRect().bottom - rootTop);
        coverRanges = Array.from(clonedElement.querySelectorAll<HTMLElement>('.pdf-scope-start'))
          .map(child => {
            const rect = child.getBoundingClientRect();
            return { top: rect.top - rootTop, bottom: rect.bottom - rootTop };
          });
        forcedBreakPositions = coverRanges
          .flatMap(range => [range.top, range.bottom])
          .filter(position => position > 0)
          .sort((a, b) => a - b);
        protectedRanges = Array.from(clonedElement.querySelectorAll<HTMLElement>('.no-print-break'))
          .map(child => {
            const rect = child.getBoundingClientRect();
            return { top: rect.top - rootTop, bottom: rect.bottom - rootTop };
          });
      },
    });

    const usablePageHeight = pageHeight - margin * 2;
    const maxSliceHeight = (canvas.width * usablePageHeight) / contentWidth;
    const minSliceHeight = maxSliceHeight * 0.6;
    const pixelScaleY = canvas.height / renderedHeight;
    const safeBreaks = breakPositions
      .map(position => position * pixelScaleY)
      .filter(position => position > 0 && position < canvas.height)
      .sort((a, b) => a - b);
    const protectedPixelRanges = protectedRanges.map(range => ({
      top: range.top * pixelScaleY,
      bottom: range.bottom * pixelScaleY,
    }));
    const coverPixelRanges = coverRanges.map(range => ({
      top: range.top * pixelScaleY,
      bottom: range.bottom * pixelScaleY,
    }));

    let start = 0;
    let pageNum = 0;
    while (start < canvas.height) {
      let end = Math.min(start + maxSliceHeight, canvas.height);
      const forcedBreak = forcedBreakPositions
        .map(position => position * pixelScaleY)
        .find(position => position > start + 1 && position <= end);

      if (forcedBreak !== undefined) {
        end = forcedBreak;
      } else {
        const protectedRange = protectedPixelRanges.find(range => end > range.top && end < range.bottom);
        if (protectedRange) {
          if (protectedRange.bottom <= start + maxSliceHeight) {
            end = protectedRange.bottom;
          } else if (protectedRange.top > start + minSliceHeight) {
            end = protectedRange.top;
          }
        }

        const safeBreak = safeBreaks
          .filter(position => position > start + minSliceHeight && position <= end)
          .pop();
        if (safeBreak !== undefined) end = safeBreak;
      }

      const sourceTop = Math.floor(start);
      const sourceBottom = Math.min(Math.ceil(end), canvas.height);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sourceBottom - sourceTop;
      const context = pageCanvas.getContext('2d');
      if (!context) throw new Error('Unable to create a PDF page canvas');
      context.drawImage(
        canvas,
        0,
        sourceTop,
        canvas.width,
        pageCanvas.height,
        0,
        0,
        canvas.width,
        pageCanvas.height,
      );

      if (pageNum > 0) pdf.addPage();
      const coverPage = coverPixelRanges.find(range =>
        Math.abs(start - range.top) <= 2 && Math.abs(end - range.bottom) <= 2
      );
      if (coverPage) {
        const targetAspect = pageWidth / pageHeight;
        const sourceAspect = pageCanvas.width / pageCanvas.height;
        const cropWidth = sourceAspect > targetAspect
          ? Math.floor(pageCanvas.height * targetAspect)
          : pageCanvas.width;
        const cropHeight = sourceAspect > targetAspect
          ? pageCanvas.height
          : Math.floor(pageCanvas.width / targetAspect);
        const cropLeft = Math.floor((pageCanvas.width - cropWidth) / 2);
        const cropTop = Math.floor((pageCanvas.height - cropHeight) / 2);
        const coverCanvas = document.createElement('canvas');
        coverCanvas.width = cropWidth;
        coverCanvas.height = cropHeight;
        const coverContext = coverCanvas.getContext('2d');
        if (!coverContext) throw new Error('Unable to create a full-page scope cover');
        coverContext.drawImage(
          pageCanvas,
          cropLeft,
          cropTop,
          cropWidth,
          cropHeight,
          0,
          0,
          cropWidth,
          cropHeight,
        );
        pdf.addImage(coverCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageWidth, pageHeight);
      } else {
        const sliceHeight = (pageCanvas.height / canvas.width) * contentWidth;
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, contentWidth, sliceHeight);
      }

      start = sourceBottom;
      pageNum++;
    }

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
