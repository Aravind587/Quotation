import { Injectable } from '@angular/core';
import {
  CartItem, LineItemResult, QuotationTotals, CustomerDetails, Settings,
  Project, Product, QualityTier, Addon, WoodworkScope, AccessoryScope
} from '../models';
import { PricingService } from './pricing.service';
import { getEffectiveHingeBrand } from '../data/rateCard';

@Injectable({ providedIn: 'root' })
export class ExportService {
  constructor(private pricing: PricingService) { }

  private appendWorkScopeSheet(
    wb: any,
    XLSX: any,
    opts: {
      sheetName: string;
      headerTitle: string;
      baseTotalLabel: string;
      scope: WoodworkScope;
      project: Project;
      settings: Settings;
      includeAccessories: boolean;
      includeClientNote: boolean;
    }
  ): void {
    const { sheetName, headerTitle, baseTotalLabel, scope, project, settings, includeAccessories, includeClientNote } = opts;
    const rows: any[][] = [];
    rows.push([settings.companyName, headerTitle]);
    rows.push([settings.companyAddress]);
    rows.push([`Client: ${project.client?.name || 'Valued Client'}`, '', `Quotation No: ${project.quotationNumber || 'Draft'}`]);
    rows.push([`Site: ${project.client?.address || 'Hyderabad'}`, '', `Date: ${new Date().toLocaleDateString('en-IN')}`]);
    rows.push([]);

    rows.push([
      'S.No', 'Room / Space', 'Unit Group', 'Product Description', 'Quality', 'External Finish',
      'Description',
      'Width (ft)', 'Height (ft)', 'Deduction (sft)', 'Billable Area (sft)',
      'Standard Rate (₹)', 'Net Rate (₹)', 'Hinges Applied', 'Standard Price (₹)', 'Discounted Price (₹)'
    ]);

    let sNo = 1;
    for (const room of scope.rooms) {
      for (const group of room.groups) {
        for (const item of group.items) {
          const hingeLabel = !item.hinges
            ? 'No'
            : (getEffectiveHingeBrand({ ...item, quality: item.quality || project.tier }) === 'Salice' ? 'Yes (Salice)' : 'Yes (Hettich)');
          rows.push([
            sNo++,
            room.name,
            group.name,
            item.product,
            item.quality || project.tier || 'Standard',
            item.finish,
            item.description || item.remarks || '',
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
        rows.push(['', '', '', '', '', `${group.name} Subtotal:`, '', '', '', '', '', '', '', group.subtotalStandard, group.subtotalDiscounted]);
      }
      rows.push(['', '', '', '', '', `${room.name} Total:`, '', '', '', '', '', '', '', room.subtotalStandard, room.subtotalDiscounted]);
      rows.push([]);
    }

    rows.push(['', '', '', '', '', baseTotalLabel, '', '', '', '', '', '', '', scope.subtotalStandard, scope.subtotalDiscounted]);
    rows.push([]);

    const ex = scope.extras;
    const addons = ex.addonLines
      ? this.pricing.migrateWoodworkAddonLines(ex.addonLines).lines
      : this.pricing.buildDefaultWoodworkAddonLines(ex, 0, false);
    rows.push(['EXTRAS & CHARGES']);
    addons.forEach(line => {
      const spec = this.pricing.formatAddonLineSpec(line);
      const displayVal = (line.kind === 'ww_lower_electrical' && line.total === 0) ? 'As per actuals (₹0)' : line.total;
      rows.push(['', line.label, '', '', spec, '', '', '', '', '', '', '', '', displayVal, displayVal]);
    });
    if (includeClientNote) {
      rows.push(['', 'Counter top, granite, dado tiles', '', '', 'Client scope', '', '', '', '', '', '', '', '', 'Client scope (₹0)', 'Client scope (₹0)']);
    }
    rows.push(['', '', '', '', '', 'TOTAL EXTRAS:', '', '', '', '', '', '', '', scope.extrasTotal, scope.extrasTotal]);
    rows.push([]);

    rows.push(['', '', '', '', '', 'TOTAL (Base + Extras):', '', '', '', '', '', '', '', scope.totalStandard, scope.totalDiscounted]);
    rows.push(['', '', '', '', '', `GST (${scope.gstPercent}%):`, '', '', '', '', '', '', '', scope.gstStandard, scope.gstDiscounted]);
    rows.push(['', '', '', '', '', 'GRAND TOTAL:', '', '', '', '', '', '', '', scope.grandTotalStandard, scope.grandTotalDiscounted]);
    rows.push(['', '', '', '', '', 'YOU SAVE:', '', '', '', '', '', '', '', '', scope.savingsTotal]);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 6 }, { wch: 20 }, { wch: 22 }, { wch: 26 }, { wch: 12 }, { wch: 24 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  private appendCatalogScopeSheet(
    wb: any,
    XLSX: any,
    opts: {
      sheetName: string;
      headerTitle: string;
      totalLabel: string;
      note?: string;
      scope: AccessoryScope;
      settings: Settings;
    }
  ): void {
    const { sheetName, headerTitle, totalLabel, note, scope, settings } = opts;
    const selectedItems = scope.items.filter(i => (i.quantity || 0) > 0);
    const rows: any[][] = [];
    rows.push([settings.companyName, headerTitle]);
    rows.push([]);
    rows.push(['S.No', 'Item Name', 'Brand', 'Model', 'Description', 'Unit Rate (₹)', 'Quantity', 'Amount (₹)']);
    selectedItems.forEach((item, idx) => {
      rows.push([idx + 1, item.name, item.brand || '', item.model || '', item.description, item.rate, item.quantity, item.total]);
    });
    rows.push([]);
    const discountPct = scope.discountPercent ?? 0;
    const subtotalStd = scope.subtotalStandard ?? selectedItems.reduce((sum, i) => sum + (i.total || 0), 0);
    if (discountPct > 0 && subtotalStd > scope.total) {
      rows.push(['', '', '', '', '', '', 'SUBTOTAL:', subtotalStd]);
      rows.push(['', '', '', '', '', '', `DISCOUNT (${discountPct}%):`, -(subtotalStd - scope.total)]);
    }
    rows.push(['', '', '', '', '', '', totalLabel, scope.total]);
    if (note) {
      rows.push(['', note]);
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 16 }, { wch: 24 }, { wch: 42 }, { wch: 16 }, { wch: 12 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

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

    if (project.woodworkScope || project.falseCeilingScope || project.manualWorksScope) {
      // ── SHEET 1: FALSE CEILING ─────────────────────────────────────────────
      if (project.scopes?.falseCeiling && project.falseCeilingScope) {
        const fc = project.falseCeilingScope;
        const fcRows: any[][] = [];
        fcRows.push([settings.companyName, 'FALSE CEILING QUOTATION']);
        fcRows.push([settings.companyAddress]);
        fcRows.push([`Client: ${project.client?.name || 'Valued Client'}`, '', `Quotation No: ${project.quotationNumber || 'Draft'}`]);
        fcRows.push([`Site: ${project.client?.address || 'Hyderabad'}`, '', `Date: ${new Date().toLocaleDateString('en-IN')}`]);
        fcRows.push([]);

        fcRows.push(['S.No', 'Room Name', 'Length (ft)', 'Width (ft)', 'Area', 'Wastage %', 'Billable Sft (Round -1)', 'Iterations', 'Total RFT', 'Rate (₹/sft)', 'Total Amount (₹)']);

        let computedTotalRft = 0;
        fc.rooms.forEach((r, idx) => {
          const totalRft = this.pricing.calcCeilingRoomTotalRft(r);
          computedTotalRft += totalRft;
          fcRows.push([
            idx + 1,
            r.roomName,
            r.length,
            r.width,
            r.grossArea,
            `${r.wastagePercent}%`,
            r.billableSft,
            r.rft,
            totalRft,
            r.rate,
            r.total
          ]);
        });
        const totalBillableRft = fc.totalBillableRft ?? Math.round(computedTotalRft * 100) / 100;

        fcRows.push([]);
        if ((fc.discountPercent ?? 0) > 0 && fc.roomsTotalStandard !== undefined) {
          fcRows.push(['', 'Rooms Standard Area & Amount:', '', '', '', '', fc.totalBillableSft, '', totalBillableRft, '', fc.roomsTotalStandard]);
          fcRows.push(['', `Rooms Discount (${fc.discountPercent}%):`, '', '', '', '', '', '', '', '', -(fc.roomsTotalStandard - fc.roomsTotal)]);
          fcRows.push(['', 'Rooms Discounted Amount:', '', '', '', '', fc.totalBillableSft, '', totalBillableRft, '', fc.roomsTotal]);
        } else {
          fcRows.push(['', 'Rooms Total Area & Amount:', '', '', '', '', fc.totalBillableSft, '', totalBillableRft, '', fc.roomsTotal]);
        }
        const fcAddons = this.pricing.getVisibleCeilingAddonLines(fc);
        const fcAutoQty = (fc.totalBillableSft || 0) + totalBillableRft;
        fcAddons.forEach(line => {
          fcRows.push(['', `${line.label} (${this.pricing.formatAddonLineSpec(line, fcAutoQty)}):`, '', '', '', '', '', '', '', '', line.total]);
        });
        fcRows.push([]);
        fcRows.push(['', 'FALSE CEILING SUBTOTAL:', '', '', '', '', '', '', '', '', fc.subtotal]);
        if (fc.gstPercent > 0) {
          fcRows.push(['', `GST (${fc.gstPercent}%):`, '', '', '', '', '', '', '', '', fc.gstAmount]);
        }
        fcRows.push(['', 'FALSE CEILING GRAND TOTAL:', '', '', '', '', '', '', '', '', fc.grandTotal]);

        const wsFC = XLSX.utils.aoa_to_sheet(fcRows);
        wsFC['!cols'] = [{ wch: 6 }, { wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 22 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, wsFC, 'FALSE CEILING');
      }

      // ── SHEET 2: MANUAL WORKS ──────────────────────────────────────────────
      const hasManualWorks = project.manualWorksScope && (
        (project.manualWorksScope.grandTotalDiscounted || 0) > 0 ||
        project.manualWorksScope.rooms.some(r => r.groups.length > 0)
      );
      if (hasManualWorks && project.manualWorksScope) {
        this.appendWorkScopeSheet(wb, XLSX, {
          sheetName: 'MANUAL WORKS',
          headerTitle: 'MANUAL WORKS QUOTATION',
          baseTotalLabel: 'MANUAL WORKS BASE TOTAL:',
          scope: project.manualWorksScope,
          project,
          settings,
          includeAccessories: false,
          includeClientNote: false,
        });
      }

      // ── SHEET 3: MODULAR WOODWORK ──────────────────────────────────────────
      if (project.woodworkScope) {
        this.appendWorkScopeSheet(wb, XLSX, {
          sheetName: 'MODULAR WORK',
          headerTitle: 'MODULAR WOODWORK QUOTATION',
          baseTotalLabel: 'WOODWORK BASE TOTAL:',
          scope: project.woodworkScope,
          project,
          settings,
          includeAccessories: false,
          includeClientNote: true,
        });
      }

      // ── SHEETS 4–6: ACCESSORIES / APPLIANCES / OTHERS ──────────────────────
      if (project.scopes?.accessories && project.accessoryScope) {
        this.appendCatalogScopeSheet(wb, XLSX, {
          sheetName: 'ACCESSORIES',
          headerTitle: 'ACCESSORIES LIST',
          totalLabel: 'ACCESSORIES TOTAL:',
          note: 'Note: This total flows directly into MODULAR WORK as one "ACCESSORIES" line.',
          scope: project.accessoryScope,
          settings,
        });
      }
      if (project.scopes?.appliances && project.appliancesScope && project.appliancesScope.total > 0) {
        this.appendCatalogScopeSheet(wb, XLSX, {
          sheetName: 'APPLIANCES',
          headerTitle: 'APPLIANCES',
          totalLabel: 'APPLIANCES TOTAL:',
          scope: project.appliancesScope,
          settings,
        });
      }
      if (project.scopes?.others && project.othersScope && project.othersScope.total > 0) {
        this.appendCatalogScopeSheet(wb, XLSX, {
          sheetName: 'OTHERS',
          headerTitle: 'OTHER WORKS & BOUGHT-OUT ITEMS',
          totalLabel: 'OTHERS TOTAL:',
          scope: project.othersScope,
          settings,
        });
      }

      // ── SUMMARY & PAYMENT ──────────────────────────────────────────────────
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
      if (project.scopes?.falseCeiling && project.falseCeilingScope) {
        sumRows.push([
          '1. False Ceiling Work (Total)',
          project.falseCeilingScope.grandTotalStandard ?? project.falseCeilingScope.grandTotal,
          project.falseCeilingScope.grandTotal
        ]);
      }
      if (hasManualWorks && project.manualWorksScope) {
        sumRows.push(['2. Manual Works (with Extras & GST)', project.manualWorksScope.grandTotalStandard, project.manualWorksScope.grandTotalDiscounted]);
      }
      if (project.woodworkScope) {
        sumRows.push(['3. Modular Woodwork (with Extras & GST 18%)', project.woodworkScope.grandTotalStandard, project.woodworkScope.grandTotalDiscounted]);
      }
      if (project.scopes?.accessories && project.accessoryScope && project.accessoryScope.total > 0) {
        sumRows.push(['4. Modular Accessories', project.accessoryScope.subtotalStandard ?? project.accessoryScope.total, project.accessoryScope.total]);
      }
      if (project.scopes?.appliances && project.appliancesScope && project.appliancesScope.total > 0) {
        sumRows.push(['5. Appliances', project.appliancesScope.subtotalStandard ?? project.appliancesScope.total, project.appliancesScope.total]);
      }
      if (project.scopes?.others && project.othersScope && project.othersScope.total > 0) {
        sumRows.push(['6. Others', project.othersScope.subtotalStandard ?? project.othersScope.total, project.othersScope.total]);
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
