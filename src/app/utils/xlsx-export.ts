/**
 * Standalone XLSX export utility.
 * Uses the SheetJS `xlsx` library (lazy-loaded) to generate a spreadsheet from
 * quotation data.
 *
 * For Angular components and services, prefer injecting ExportService directly.
 */

import { CartItem, LineItemResult, QuotationTotals, CustomerDetails, Settings } from '../models';

export interface XlsxExportParams {
  lineItems: (CartItem & LineItemResult)[];
  totals: QuotationTotals;
  customer: CustomerDetails;
  quotationNumber: string;
  quotationDate: string;
  settings: Settings;
}

export async function exportQuotationXLSX(params: XlsxExportParams): Promise<void> {
  const XLSX = await import('xlsx');
  const { lineItems, totals, customer, quotationNumber, quotationDate, settings } = params;

  const rows: any[][] = [];

  // Company header block
  rows.push([settings.companyName, '', '', '', '', '', '']);
  rows.push([settings.companyTagline, '', '', '', '', '', '']);
  rows.push([settings.companyAddress, '', '', '', '', '', '']);
  rows.push([`${settings.companyPhone} | ${settings.companyEmail}`, '', '', '', '', '', '']);
  rows.push([`GST: ${settings.companyGST}`, '', '', '', '', '', '']);
  rows.push(['', '', '', '', '', '', '']);

  // Customer / quotation block
  rows.push(['QUOTATION', '', '', '', '', '', '']);
  rows.push([
    `Quotation No: ${quotationNumber}`, '', '',
    `Date: ${new Date(quotationDate).toLocaleDateString('en-IN')}`, '', '', '',
  ]);
  rows.push(['BILL TO', '', '', '', '', '', '']);
  rows.push([customer.name, '', '', '', '', '', '']);
  rows.push([customer.phone, '', '', customer.email, '', '', '']);
  rows.push([customer.address, '', '', customer.city, '', '', '']);
  rows.push([`Project: ${customer.projectName || 'N/A'}`, '', '', '', '', '', '']);

  // Table header
  rows.push(['#', 'Description', 'Room / Label', 'Tier', 'Qty / Area', 'Rate (₹)', 'Amount (₹)']);

  // Line items
  lineItems.forEach((item, idx) => {
    const unitLabelStr = item.product.unitType === 'per_sqft' ? 'sq ft'
      : item.product.unitType === 'per_rft' ? 'rft' : 'unit';
    rows.push([
      idx + 1,
      item.product.name,
      item.roomLabel || '-',
      item.tier?.tierName || '-',
      `${item.qty} ${unitLabelStr}`,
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

  // Totals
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
  ws['!cols'] = [
    { wch: 5 }, { wch: 40 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 18 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Quotation');
  XLSX.writeFile(wb, `${settings.companyName.replace(/\s+/g, '-')}-Quote-${quotationNumber}.xlsx`);
}
