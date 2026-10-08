import { Injectable } from '@angular/core';
import { CartItem, LineItemResult, QuotationTotals, CustomerDetails, Settings } from '../models';
import { PricingService } from './pricing.service';

@Injectable({ providedIn: 'root' })
export class ExportService {
  constructor(private pricing: PricingService) {}

  async downloadQuotationPDF(elementId = 'quotation-printable', filename = 'quotation'): Promise<void> {
    const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas'),
    ]);
    const element = document.getElementById(elementId);
    if (!element) { console.error(`Element #${elementId} not found`); return; }

    const originalOverflow = element.style.overflow;
    const originalMaxH     = element.style.maxHeight;
    element.style.overflow  = 'visible';
    element.style.maxHeight = 'none';

    try {
      const canvas = await html2canvas(element, {
        scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff',
      });
      element.style.overflow  = originalOverflow;
      element.style.maxHeight = originalMaxH;

      const imgData    = canvas.toDataURL('image/png');
      const pdf        = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth  = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin     = 10;
      const contentWidth     = pageWidth - margin * 2;
      const scaledImgWidth   = contentWidth;
      const scaledImgHeight  = (canvas.height / canvas.width) * scaledImgWidth;
      const usablePageHeight = pageHeight - margin * 2;
      let yPosition = 0, pageNum = 0;

      while (yPosition < scaledImgHeight) {
        if (pageNum > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, margin - yPosition, scaledImgWidth, scaledImgHeight);
        pdf.setFillColor(255, 255, 255);
        pdf.rect(0, pageHeight - margin + 0.5, pageWidth, margin + 1, 'F');
        yPosition += usablePageHeight;
        pageNum++;
      }
      pdf.save(`${filename}.pdf`);
    } catch (err) {
      element.style.overflow  = originalOverflow;
      element.style.maxHeight = originalMaxH;
      throw err;
    }
  }

  printQuotation(): void { window.print(); }

  async downloadXLSX(params: {
    lineItems: (CartItem & LineItemResult)[];
    totals: QuotationTotals;
    customer: CustomerDetails;
    quotationNumber: string;
    quotationDate: string;
    settings: Settings;
  }): Promise<void> {
    const XLSX = await import('xlsx');
    const { lineItems, totals, customer, quotationNumber, quotationDate, settings } = params;

    const rows: any[][] = [];

    // Company header block (rows 0-5)
    rows.push([settings.companyName, '', '', '', '', '', '']);
    rows.push([settings.companyTagline, '', '', '', '', '', '']);
    rows.push([settings.companyAddress, '', '', '', '', '', '']);
    rows.push([`${settings.companyPhone} | ${settings.companyEmail}`, '', '', '', '', '', '']);
    rows.push([`GST: ${settings.companyGST}`, '', '', '', '', '', '']);
    rows.push(['', '', '', '', '', '', '']);

    // Customer bill-to block (rows 6-12)
    rows.push(['QUOTATION', '', '', '', '', '', '']);
    rows.push([`Quotation No: ${quotationNumber}`, '', '', `Date: ${new Date(quotationDate).toLocaleDateString('en-IN')}`, '', '', '']);
    rows.push(['BILL TO', '', '', '', '', '', '']);
    rows.push([customer.name, '', '', '', '', '', '']);
    rows.push([customer.phone, '', '', customer.email, '', '', '']);
    rows.push([customer.address, '', '', customer.city, '', '', '']);
    rows.push([`Project: ${customer.projectName || 'N/A'}`, '', '', '', '', '', '']);

    // Table header (row 13)
    rows.push(['#', 'Description', 'Room / Label', 'Tier', 'Qty / Area', 'Rate (₹)', 'Amount (₹)']);

    // Line items
    lineItems.forEach((item, idx) => {
      const unitLabel = item.product.unitType === 'per_sqft' ? 'sq ft'
        : item.product.unitType === 'per_rft' ? 'rft' : 'unit';
      rows.push([
        idx + 1,
        item.product.name,
        item.roomLabel || '-',
        item.tier?.tierName || '-',
        `${item.qty} ${unitLabel}`,
        item.unitRate,
        item.lineTotal,
      ]);
      if (item.tier?.materialSpec) {
        rows.push(['', `  Spec: ${item.tier.materialSpec}`, '', '', '', '', '']);
      }
      if (item.selectedAddons?.length > 0) {
        item.selectedAddons.forEach(addon => {
          rows.push(['', `  + ${addon.name}`, '', '', '', addon.price, '']);
        });
      }
    });

    rows.push(['', '', '', '', '', '', '']);

    // Totals block
    rows.push(['', '', '', '', '', 'Subtotal:', totals.subtotal]);
    if (totals.discountAmount > 0) {
      rows.push(['', '', '', '', '', 'Discount:', -totals.discountAmount]);
      rows.push(['', '', '', '', '', 'Taxable Amount:', totals.taxableAmount]);
    }
    rows.push(['', '', '', '', '', `CGST (${totals.gstPercent / 2}%):`, totals.taxAmount / 2]);
    rows.push(['', '', '', '', '', `SGST (${totals.gstPercent / 2}%):`, totals.taxAmount / 2]);
    if (totals.installationCharge > 0) {
      rows.push(['', '', '', '', '', 'Installation:', totals.installationCharge]);
    }
    if (totals.transportCharge > 0) {
      rows.push(['', '', '', '', '', 'Transport:', totals.transportCharge]);
    }
    rows.push(['', '', '', '', '', 'GRAND TOTAL:', totals.grandTotal]);

    rows.push(['', '', '', '', '', '', '']);

    // Terms
    rows.push(['Terms & Conditions']);
    settings.termsAndConditions.forEach((term, idx) => {
      rows.push([`${idx + 1}. ${term}`]);
    });

    rows.push(['', '', '', '', '', '', '']);
    rows.push(['This is a computer-generated quotation. No signature required.']);
    rows.push([`Thank you for choosing ${settings.companyName}!`]);

    const ws = XLSX.utils.aoa_to_sheet(rows);

    // Column widths
    ws['!cols'] = [
      { wch: 5 }, { wch: 40 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 18 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Quotation');
    XLSX.writeFile(wb, `${settings.companyName.replace(/\s+/g, '-')}-Quote-${quotationNumber}.xlsx`);
  }
}
