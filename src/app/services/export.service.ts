import { Injectable } from '@angular/core';
import {
  CartItem, LineItemResult, QuotationTotals, CustomerDetails, Settings,
  Project, Product, QualityTier, Addon
} from '../models';
import { PricingService } from './pricing.service';

@Injectable({ providedIn: 'root' })
export class ExportService {
  constructor(private pricing: PricingService) { }

  async downloadQuotationPDF(elementId = 'quotation-printable', filename = 'quotation'): Promise<void> {
    const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas'),
    ]);
    const element = document.getElementById(elementId);
    if (!element) { console.error(`Element #${elementId} not found`); return; }

    const originalOverflow = element.style.overflow;
    const originalMaxH = element.style.maxHeight;
    element.style.overflow = 'visible';
    element.style.maxHeight = 'none';

    try {
      const canvas = await html2canvas(element, {
        scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff',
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
      element.style.overflow = originalOverflow;
      element.style.maxHeight = originalMaxH;
      throw err;
    }
  }

  printQuotation(): void { window.print(); }

  async downloadProjectXLSX(params: {
    project: Project;
    settings: Settings;
    products: Product[];
    qualityTiers: QualityTier[];
    addons: Addon[];
  }): Promise<void> {
    const XLSX = await import('xlsx');
    const { project, settings } = params;
    const wb = XLSX.utils.book_new();

    // Check if project has LA ITALIYA 3-Scope format
    if (project.woodworkScope || project.falseCeilingScope) {
      // ── SHEET 1: MODULAR WORK ──────────────────────────────────────────────
      if (project.woodworkScope) {
        const wwRows: any[][] = [];
        wwRows.push([settings.companyName, 'MODULAR WOODWORK QUOTATION']);
        wwRows.push([settings.companyAddress]);
        wwRows.push([`Client: ${project.client?.name || 'Valued Client'}`, '', `Quotation No: ${project.quotationNumber || 'Draft'}`]);
        wwRows.push([`Site: ${project.client?.address || 'Hyderabad'}`, '', `Date: ${new Date().toLocaleDateString('en-IN')}`]);
        wwRows.push([]);

        wwRows.push([
          'S.No', 'Room / Space', 'Unit Group', 'Product Description', 'Quality', 'External Finish',
          'Width (ft)', 'Height (ft)', 'Deduction (sft)', 'Billable Area (sft)',
          'Standard Rate (₹)', 'Net Rate (₹)', 'Hinges Applied', 'Standard Price (₹)', 'Discounted Price (₹)'
        ]);

        let sNo = 1;
        for (const room of project.woodworkScope.rooms) {
          for (const group of room.groups) {
            for (const item of group.items) {
              const hingeLabel = !item.hinges
                ? 'No'
                : (item.hingeBrand === 'Salice' ? 'Yes (Salice)' : 'Yes (Hettich)');
              wwRows.push([
                sNo++,
                room.name,
                group.name,
                item.product,
                item.quality || project.tier || 'Standard',
                item.finish,
                item.width,
                item.height,
                item.deduction,
                item.area,
                item.baseRate,
                item.netRate,
                hingeLabel,
                item.standardPrice,
                item.discountedPrice
              ]);
            }
            wwRows.push(['', '', '', '', '', `${group.name} Subtotal:`, '', '', '', '', '', '', '', group.subtotalStandard, group.subtotalDiscounted]);
          }
          wwRows.push(['', '', '', '', '', `${room.name} Total:`, '', '', '', '', '', '', '', room.subtotalStandard, room.subtotalDiscounted]);
          wwRows.push([]);
        }

        wwRows.push(['', '', '', '', '', 'WOODWORK BASE TOTAL:', '', '', '', '', '', '', '', project.woodworkScope.subtotalStandard, project.woodworkScope.subtotalDiscounted]);
        wwRows.push([]);

        // Extras
        const ex = project.woodworkScope.extras;
        const accTotal = project.scopes?.accessories ? (project.accessoryScope?.total || 0) : 0;
        const wwAddons = ex.addonLines ?? this.pricing.buildDefaultWoodworkAddonLines(ex, accTotal);
        wwRows.push(['EXTRAS & CHARGES']);
        wwAddons.forEach(line => {
          const spec = this.pricing.formatAddonLineSpec(line);
          const displayVal = (line.kind === 'ww_lower_electrical' && line.total === 0) ? 'As per actuals (₹0)' : line.total;
          wwRows.push(['', line.label, '', '', spec, '', '', '', '', '', '', '', '', displayVal, displayVal]);
        });
        wwRows.push(['', 'Counter top, granite, dado tiles', '', '', 'Client scope', '', '', '', '', '', '', '', '', 'Client scope (₹0)', 'Client scope (₹0)']);
        wwRows.push(['', '', '', '', '', 'TOTAL EXTRAS:', '', '', '', '', '', '', '', project.woodworkScope.extrasTotal, project.woodworkScope.extrasTotal]);
        wwRows.push([]);

        // Totals & GST
        wwRows.push(['', '', '', '', '', 'TOTAL (Woodwork + Extras):', '', '', '', '', '', '', '', project.woodworkScope.totalStandard, project.woodworkScope.totalDiscounted]);
        wwRows.push(['', '', '', '', '', `GST (${project.woodworkScope.gstPercent}%):`, '', '', '', '', '', '', '', project.woodworkScope.gstStandard, project.woodworkScope.gstDiscounted]);
        wwRows.push(['', '', '', '', '', 'GRAND TOTAL:', '', '', '', '', '', '', '', project.woodworkScope.grandTotalStandard, project.woodworkScope.grandTotalDiscounted]);
        wwRows.push(['', '', '', '', '', 'YOU SAVE:', '', '', '', '', '', '', '', '', project.woodworkScope.savingsTotal]);

        const wsWW = XLSX.utils.aoa_to_sheet(wwRows);
        wsWW['!cols'] = [{ wch: 6 }, { wch: 20 }, { wch: 22 }, { wch: 26 }, { wch: 12 }, { wch: 24 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, wsWW, 'MODULAR WORK');
      }

      // ── SHEET 2: FALSE CEILING ─────────────────────────────────────────────
      if (project.scopes?.falseCeiling && project.falseCeilingScope) {
        const fc = project.falseCeilingScope;
        const fcRows: any[][] = [];
        fcRows.push([settings.companyName, 'FALSE CEILING QUOTATION']);
        fcRows.push([settings.companyAddress]);
        fcRows.push([`Client: ${project.client?.name || 'Valued Client'}`, '', `Quotation No: ${project.quotationNumber || 'Draft'}`]);
        fcRows.push([`Site: ${project.client?.address || 'Hyderabad'}`, '', `Date: ${new Date().toLocaleDateString('en-IN')}`]);
        fcRows.push([]);

        fcRows.push(['S.No', 'Room Name', 'Length (ft)', 'Width (ft)', 'Gross Area (sft)', 'Wastage %', 'Billable Sft (Round -1)', 'RFT (Border/Cove)', 'Adjustment (+/- sft)', 'Adjustment Reason', 'Rate (₹/sft)', 'Room Total (₹)']);

        fc.rooms.forEach((r, idx) => {
          fcRows.push([
            idx + 1,
            r.roomName,
            r.length,
            r.width,
            r.grossArea,
            `${r.wastagePercent}%`,
            r.billableSft,
            r.rft,
            r.manualAdjustmentSft,
            r.adjustmentReason || '-',
            r.rate,
            r.total
          ]);
        });

        fcRows.push([]);
        fcRows.push(['', 'Rooms Total Area & Amount:', '', '', '', '', fc.totalBillableSft, '', '', '', '', fc.roomsTotal]);
        const fcAddons = this.pricing.getVisibleCeilingAddonLines(fc);
        fcAddons.forEach(line => {
          fcRows.push(['', `${line.label} (${this.pricing.formatAddonLineSpec(line, fc.totalBillableSft)}):`, '', '', '', '', '', '', '', '', '', line.total]);
        });
        fcRows.push([]);
        fcRows.push(['', 'FALSE CEILING SUBTOTAL:', '', '', '', '', '', '', '', '', '', fc.subtotal]);
        if (fc.gstPercent > 0) {
          fcRows.push(['', `GST (${fc.gstPercent}%):`, '', '', '', '', '', '', '', '', '', fc.gstAmount]);
        }
        fcRows.push(['', 'FALSE CEILING GRAND TOTAL:', '', '', '', '', '', '', '', '', '', fc.grandTotal]);

        const wsFC = XLSX.utils.aoa_to_sheet(fcRows);
        wsFC['!cols'] = [{ wch: 6 }, { wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 12 }, { wch: 22 }, { wch: 18 }, { wch: 20 }, { wch: 24 }, { wch: 14 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, wsFC, 'FALSE CEILING');
      }

      // ── SHEET 3: ACCESSORIES ───────────────────────────────────────────────
      if (project.scopes?.accessories && project.accessoryScope) {
        const acc = project.accessoryScope;
        const selectedAccItems = acc.items.filter(i => (i.quantity || 0) > 0);
        const accRows: any[][] = [];
        accRows.push([settings.companyName, 'MODULAR KITCHEN ACCESSORIES LIST']);
        accRows.push([]);
        accRows.push(['S.No', 'Item Name', 'Description', 'Unit Rate (₹)', 'Quantity', 'Amount (₹)']);
        selectedAccItems.forEach((item, idx) => {
          accRows.push([idx + 1, item.name, item.description, item.rate, item.quantity, item.total]);
        });
        accRows.push([]);
        accRows.push(['', '', '', '', 'ACCESSORIES TOTAL:', acc.total]);
        accRows.push(['', 'Note: This total flows directly into MODULAR WORK as one "ACCESSORIES" line.']);

        const wsAcc = XLSX.utils.aoa_to_sheet(accRows);
        wsAcc['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 45 }, { wch: 16 }, { wch: 12 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, wsAcc, 'ACCESSORIES');
      }

      // ── SHEET 4: SUMMARY & PAYMENT ─────────────────────────────────────────
      const sumRows: any[][] = [];
      sumRows.push([settings.companyName, 'PROJECT CONSOLIDATED SUMMARY']);
      sumRows.push([settings.companyTagline]);
      sumRows.push([settings.companyAddress]);
      sumRows.push([`Phone: ${settings.companyPhone} | Email: ${settings.companyEmail} | Web: ${settings.companyWebsite}`]);
      sumRows.push([`GSTIN: ${settings.companyGST}`]);
      sumRows.push([]);

      sumRows.push(['QUOTATION DETAILS']);
      sumRows.push([`Quotation Number: ${project.quotationNumber || 'Draft'}`]);
      sumRows.push([`Client: ${project.client?.name || 'Valued Client'}`]);
      sumRows.push([`Property: ${project.propertyType || '3 BHK Residence'}`]);
      sumRows.push([`Date of Issue: ${new Date().toLocaleDateString('en-IN')}`]);
      sumRows.push([`Quotation Valid Until: ${project.validUntil || '30 days'}`]);
      sumRows.push([]);

      sumRows.push(['SCOPE SUMMARY', 'STANDARD (₹)', 'DISCOUNTED / NET (₹)']);
      if (project.woodworkScope) {
        sumRows.push(['1. Modular Woodwork (with Extras & GST 18%)', project.woodworkScope.grandTotalStandard, project.woodworkScope.grandTotalDiscounted]);
      }
      if (project.scopes?.falseCeiling && project.falseCeilingScope) {
        sumRows.push(['2. False Ceiling Work (Total)', project.falseCeilingScope.grandTotal, project.falseCeilingScope.grandTotal]);
      }
      if (project.scopes?.accessories && project.accessoryScope && project.accessoryScope.total > 0) {
        sumRows.push(['3. Modular Accessories (Flowed into Woodwork)', `(Included in #1: ₹${project.accessoryScope.total})`, `(Included in #1: ₹${project.accessoryScope.total})`]);
      }

      const combinedTotals = this.pricing.calcCombinedProjectTotals(project);
      sumRows.push([]);
      sumRows.push(['COMBINED PROJECT TOTAL:', combinedTotals.combinedStandardTotal, combinedTotals.combinedGrandTotal]);
      sumRows.push(['TOTAL SAVINGS (YOU SAVE):', '', combinedTotals.savingsAmount]);
      sumRows.push([]);

      // Payment Schedule
      sumRows.push(['PAYMENT SCHEDULE']);
      if (project.paymentSchedule && project.paymentSchedule.length > 0) {
        project.paymentSchedule.forEach(m => {
          sumRows.push([m.label, m.amount, m.notes || '']);
        });
        const schedSum = project.paymentSchedule.reduce((sum, m) => sum + m.amount, 0);
        sumRows.push(['Total Payment Milestones:', schedSum]);
      }
      sumRows.push([]);

      // Bank Details
      sumRows.push(['BANK TRANSFER DETAILS']);
      sumRows.push([`Bank Name: ${settings.bankName || 'HDFC Bank'}`]);
      sumRows.push([`Account Number: ${settings.accountNumber || '50200012345678'}`]);
      sumRows.push([`IFSC Code: ${settings.ifscCode || 'HDFC0001234'}`]);
      sumRows.push([`Branch: ${settings.branch || 'Jubilee Hills, Hyderabad'}`]);
      sumRows.push([]);

      // Terms
      sumRows.push(['TERMS & CONDITIONS']);
      settings.termsAndConditions.forEach((t, i) => sumRows.push([`${i + 1}. ${t}`]));

      const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
      wsSum['!cols'] = [{ wch: 48 }, { wch: 22 }, { wch: 28 }];
      XLSX.utils.book_append_sheet(wb, wsSum, 'SUMMARY & PAYMENT');

      const safeNum = project.quotationNumber ? project.quotationNumber.replace(/[^a-zA-Z0-9-]/g, '') : 'Quote';
      XLSX.writeFile(wb, `${settings.companyName.replace(/\s+/g, '-')}-Quotation-${safeNum}.xlsx`);
      return;
    }

    // Fallback legacy single-sheet export
    const rows: any[][] = [];
    rows.push([settings.companyName]);
    rows.push([settings.companyAddress]);
    rows.push([`Quotation Ref: ${project.quotationNumber ?? 'Draft'}`]);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Quotation');
    XLSX.writeFile(wb, `${project.name.replace(/\s+/g, '-')}-Quotation.xlsx`);
  }
}
