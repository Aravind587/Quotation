import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { SettingsService } from '../../services/settings.service';
import { PricingService } from '../../services/pricing.service';
import { ExportService } from '../../services/export.service';
import {
  Project, Product, QualityTier, Addon, AddonLineItem,
  QuotationPdfTheme, WoodworkLineItem, WoodworkScope,
  AccessoryItem, FalseCeilingRoom
} from '../../models';
import { getEffectiveHingeBrand, getWoodworkItemDescription } from '../../data/rateCard';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';
import addonsData from '../../data/addons.json';

type CanonicalPdfTheme = 'ECONOMY' | 'STANDARD' | 'PREMIUM' | 'LUXURY';

interface ThemePaletteTokens {
  id: CanonicalPdfTheme;
  label: string;
  tagline: string;
  bestFor: string;
  dotColor: string;
  coverTitle: string;
  coverSubtitle: string;
  docShellClass: string;
  sectionHdrClass: string;
  sectionTitleClass: string;
  sectionDotClass: string;
  sectionBadgeBgClass: string;
  sectionBadgeTextClass: string;
  tableBoxClass: string;
  tableHeadClass: string;
  roomRowClass: string;
  groupRowClass: string;
  subtotalRowClass: string;
  subTableBoxClass: string;
  subTableTitleClass: string;
  subTotalRowClass: string;
  totalsCardClass: string;
  grandTotalRowClass: string;
  grandTotalTextClass: string;
  summaryBannerClass: string;
  summaryTileClass: string;
  summaryAccentClass: string;
  infoCardClass: string;
  infoCardTitleClass: string;
  termsCardClass: string;
  sigGridClass: string;
  sigCardClass: string;
  materialCardClass: string;
}

const FINISH_SWATCH_MAP: Array<{ pattern: RegExp; color: string; desc: string }> = [
  { pattern: /laminate.*polymer/i, color: '#D6BFA6', desc: 'HDF / BWP core with polymer & HPL finish' },
  { pattern: /fluted glass|tinted glass|glass/i, color: '#94A3B8', desc: 'Aluminium slim profile with toughened architectural glass' },
  { pattern: /pre-?lam/i, color: '#CBD5E1', desc: 'Factory-pressed decorative melamine board' },
  { pattern: /laminate/i, color: '#C69F73', desc: '1mm high-pressure decorative scratch-resistant laminate' },
  { pattern: /acrylic/i, color: '#F1F5F9', desc: 'High-gloss UV-stabilized seamless acrylic fascia' },
  { pattern: /polymer/i, color: '#E2D4C3', desc: '3D thermoformed contoured seamless polymer shutter' },
  { pattern: /veneer/i, color: '#6E472B', desc: 'Natural timber slice veneer on BWP ply with PU seal' },
  { pattern: /pu|paint/i, color: '#E5DEC9', desc: 'Multi-coat automotive-grade polyurethane finish' },
  { pattern: /lacquer/i, color: '#1E293B', desc: 'Piano-grade satin/gloss lacquer surface' },
  { pattern: /ss|stainless/i, color: '#9CA3AF', desc: 'Brushed 304-grade corrosion-proof stainless steel' },
  { pattern: /louver|beading/i, color: '#8B5E3C', desc: 'Architectural fluted panel & timber molding trim' },
  { pattern: /texture/i, color: '#A8A29E', desc: 'Hand-troweled textured mineral accent finish' },
  { pattern: /wallpaper/i, color: '#D6CFC7', desc: 'Imported washable vinyl-backed wallcovering' },
  { pattern: /mirror/i, color: '#BAE6FD', desc: '5mm copper-free silvered mirror with polished edge' },
];

const THEME_CONFIGS: Record<CanonicalPdfTheme, ThemePaletteTokens> = {
  ECONOMY: {
    id: 'ECONOMY',
    label: 'Economy',
    tagline: 'Functional | Simple | Clear',
    bestFor: 'Budget-conscious projects, rental homes and basic interiors.',
    dotColor: '#475569',
    coverTitle: 'Interior Quotation',
    coverSubtitle: 'Functional, Simple & Transparent BoQ Presentation',
    docShellClass: 'bg-white text-slate-800 max-w-[820px] mx-auto shadow-card border border-slate-200 rounded-xl overflow-hidden',
    sectionHdrClass: 'pdf-section-hdr flex items-center justify-between px-4 py-2.5 rounded-t-md rounded-b-none bg-slate-800 border border-slate-800 border-l-4 border-l-slate-500 text-white mb-0',
    sectionTitleClass: 'text-xs font-extrabold uppercase tracking-wider text-white',
    sectionDotClass: 'w-2 h-2 rounded-full bg-sky-300',
    sectionBadgeBgClass: 'bg-white border border-slate-300',
    sectionBadgeTextClass: 'text-slate-900',
    tableBoxClass: 'overflow-x-auto border-x border-b border-slate-200 rounded-t-none rounded-b-md mb-3',
    tableHeadClass: 'bg-slate-100 text-[10px] uppercase font-bold text-slate-700 tracking-wider border-b border-slate-300',
    roomRowClass: 'bg-slate-50 font-bold text-slate-900 border-t border-slate-300',
    groupRowClass: 'bg-white text-slate-800 font-bold border-t border-slate-200',
    subtotalRowClass: 'bg-slate-800 text-white font-bold',
    subTableBoxClass: 'border border-slate-200 rounded-md overflow-hidden mb-3',
    subTableTitleClass: 'bg-slate-100 px-4 py-2 border-b border-slate-200 font-bold text-slate-800 uppercase text-[10px] tracking-wider',
    subTotalRowClass: 'bg-slate-100 font-bold border-t border-slate-300 text-slate-900',
    totalsCardClass: 'bg-slate-50 rounded-md p-4 border border-slate-200 text-xs',
    grandTotalRowClass: 'rounded bg-slate-800 text-white px-3 py-2',
    grandTotalTextClass: 'text-white',
    summaryBannerClass: 'mb-6 p-5 rounded-lg bg-slate-900 text-white',
    summaryTileClass: 'p-3 rounded bg-slate-800/80 border border-slate-700',
    summaryAccentClass: 'text-slate-200',
    infoCardClass: 'p-4 rounded-md bg-slate-50 border border-slate-200',
    infoCardTitleClass: 'text-slate-900',
    termsCardClass: 'mb-6 text-[11px] text-slate-600 bg-slate-50 p-4 rounded-md border border-slate-200',
    sigGridClass: 'pt-6 border-t-2 border-slate-300 grid grid-cols-2 gap-6 text-xs',
    sigCardClass: 'p-3',
    materialCardClass: 'p-3 rounded-md bg-slate-50 border border-slate-200',
  },
  STANDARD: {
    id: 'STANDARD',
    label: 'Standard',
    tagline: 'Professional | Structured | Modern',
    bestFor: 'Apartments, 2BHK / 3BHK homes and standard interior projects.',
    dotColor: '#0F2744',
    coverTitle: 'Interior Design Quotation',
    coverSubtitle: 'Modern Architectural Specification & Detailed BoQ',
    docShellClass: 'bg-white text-slate-900 max-w-[820px] mx-auto shadow-card border border-slate-200 rounded-xl overflow-hidden',
    sectionHdrClass: 'pdf-section-hdr flex items-center justify-between px-4 py-2.5 rounded-t-lg rounded-b-none bg-[#0F2744] text-white mb-0',
    sectionTitleClass: 'text-xs font-extrabold uppercase tracking-wider text-white',
    sectionDotClass: 'w-2 h-2 rounded-full bg-sky-300',
    sectionBadgeBgClass: 'bg-white/15 border border-white/25',
    sectionBadgeTextClass: 'text-white',
    tableBoxClass: 'overflow-x-auto border-x border-b border-slate-200 rounded-t-none rounded-b-lg mb-3',
    tableHeadClass: 'bg-[#17365D] text-[10px] uppercase font-bold text-white tracking-wider',
    roomRowClass: 'bg-sky-50/70 font-bold text-[#0F2744] border-t border-slate-300',
    groupRowClass: 'bg-slate-100 text-[#0F2744] font-bold border-t border-slate-200',
    subtotalRowClass: 'bg-[#0F2744] text-white font-bold',
    subTableBoxClass: 'border border-slate-200 rounded-lg overflow-hidden mb-3',
    subTableTitleClass: 'bg-[#17365D] px-4 py-2 font-bold text-white uppercase text-[10px] tracking-wider',
    subTotalRowClass: 'bg-sky-50 font-bold border-t-2 border-[#0F2744] text-[#0F2744]',
    totalsCardClass: 'bg-slate-50 rounded-lg p-4 border border-slate-200 text-xs',
    grandTotalRowClass: 'rounded-lg bg-[#0F2744] text-white px-3 py-2',
    grandTotalTextClass: 'text-sky-200',
    summaryBannerClass: 'mb-6 p-5 rounded-xl bg-[#0F2744] text-white border-b-4 border-sky-400',
    summaryTileClass: 'p-3 rounded-lg bg-white/10 border border-white/15',
    summaryAccentClass: 'text-sky-300',
    infoCardClass: 'p-4 rounded-lg bg-slate-50 border border-slate-200 border-l-4 border-l-[#0F2744]',
    infoCardTitleClass: 'text-[#0F2744]',
    termsCardClass: 'mb-6 text-[11px] text-slate-600 bg-slate-50 p-4 rounded-lg border border-slate-200',
    sigGridClass: 'pt-6 border-t-2 border-[#0F2744] grid grid-cols-2 gap-6 text-xs',
    sigCardClass: 'p-3 bg-slate-50 rounded-lg border border-slate-200',
    materialCardClass: 'p-3 rounded-lg bg-slate-50 border border-slate-200',
  },
  PREMIUM: {
    id: 'PREMIUM',
    label: 'Premium',
    tagline: 'Elegant | Detailed | Sophisticated',
    bestFor: 'Premium residences, complete home interiors and customised modular solutions.',
    dotColor: '#7C5D43',
    coverTitle: 'Interior Design Quotation',
    coverSubtitle: 'Premium Interiors, Curated Brands & Modular Concepts',
    docShellClass: 'bg-[#FCF9F5] text-[#3D2E22] max-w-[820px] mx-auto shadow-card border border-[#D8C9B8] rounded-xl overflow-hidden',
    sectionHdrClass: 'pdf-section-hdr flex items-center justify-between px-4 py-2.5 rounded-t-lg rounded-b-none bg-[#6F5239] text-[#FAF5EE] mb-0',
    sectionTitleClass: 'text-xs font-extrabold uppercase tracking-wider text-[#FAF5EE]',
    sectionDotClass: 'w-2 h-2 rounded-full bg-[#E5CEB3]',
    sectionBadgeBgClass: 'bg-white/15 border border-[#E5CEB3]/40',
    sectionBadgeTextClass: 'text-[#FDF7EE]',
    tableBoxClass: 'overflow-x-auto border-x border-b border-[#D8C9B8] rounded-t-none rounded-b-lg bg-white mb-3',
    tableHeadClass: 'bg-[#85674D] text-[10px] uppercase font-bold text-[#FAF5EE] tracking-wider',
    roomRowClass: 'bg-[#F5EDE3] font-bold text-[#3D2E22] border-t border-[#D8C9B8]',
    groupRowClass: 'bg-[#EBE0D2] text-[#4E3928] font-bold border-t border-[#D8C9B8]',
    subtotalRowClass: 'bg-[#5A412D] text-[#FAF5EE] font-bold',
    subTableBoxClass: 'border border-[#D8C9B8] rounded-lg bg-white overflow-hidden mb-3',
    subTableTitleClass: 'bg-[#EBE0D2] px-4 py-2 border-b border-[#D8C9B8] font-bold text-[#4E3928] uppercase text-[10px] tracking-wider',
    subTotalRowClass: 'bg-[#F5EDE3] font-bold border-t-2 border-[#85674D] text-[#3D2E22]',
    totalsCardClass: 'bg-[#F5EDE3] rounded-lg p-4 border border-[#D8C9B8] text-xs',
    grandTotalRowClass: 'rounded-lg bg-[#5A412D] text-[#FAF5EE] px-3 py-2',
    grandTotalTextClass: 'text-[#F1D8B8]',
    summaryBannerClass: 'mb-6 p-5 rounded-xl bg-[#4E3928] text-[#FAF5EE] border border-[#CBB6A0]',
    summaryTileClass: 'p-3 rounded-lg bg-white/10 border border-[#E5CEB3]/25',
    summaryAccentClass: 'text-[#E5CEB3]',
    infoCardClass: 'p-4 rounded-lg bg-white border border-[#D8C9B8]',
    infoCardTitleClass: 'text-[#5A412D]',
    termsCardClass: 'mb-6 text-[11px] text-[#5C493A] bg-white p-4 rounded-lg border border-[#D8C9B8]',
    sigGridClass: 'pt-6 border-t-2 border-[#CBB6A0] grid grid-cols-2 gap-6 text-xs',
    sigCardClass: 'p-3 bg-white rounded-lg border border-[#D8C9B8]',
    materialCardClass: 'p-3 rounded-lg bg-white border border-[#D8C9B8]',
  },
  LUXURY: {
    id: 'LUXURY',
    label: 'Luxury',
    tagline: 'Exclusive | Experiential | Bespoke',
    bestFor: 'Luxury homes, villas, flagship residences and high-value bespoke projects.',
    dotColor: '#2C1D14',
    coverTitle: 'The Art of Living',
    coverSubtitle: 'Bespoke Interior Design Proposal & Finishes Dossier',
    docShellClass: 'bg-[#FCF9F4] text-[#2C1D14] max-w-[820px] mx-auto shadow-card border-2 border-[#C8A464]/70 rounded-xl overflow-hidden',
    sectionHdrClass: 'pdf-section-hdr flex items-center justify-between px-4 py-2.5 rounded-t-lg rounded-b-none bg-[#2C1D14] text-[#FAF3E6] border-b-2 border-[#C8A464] mb-0',
    sectionTitleClass: 'text-xs font-extrabold uppercase tracking-wider text-[#FAF3E6]',
    sectionDotClass: 'w-2.5 h-2.5 rounded-full bg-[#D4AF37]',
    sectionBadgeBgClass: 'bg-[#3D291D] border border-[#C8A464]/60',
    sectionBadgeTextClass: 'text-[#F1D58A]',
    tableBoxClass: 'overflow-x-auto border-x border-b border-[#D6C3A5] rounded-t-none rounded-b-lg bg-white mb-3',
    tableHeadClass: 'bg-[#3A261A] text-[10px] uppercase font-bold text-[#F5E6C8] tracking-wider border-b-2 border-[#C8A464]',
    roomRowClass: 'bg-[#F5EDE1] font-bold text-[#2C1D14] border-t border-[#D6C3A5]',
    groupRowClass: 'bg-[#EFE3D0] text-[#3A261A] font-bold border-t border-[#C8A464]/60',
    subtotalRowClass: 'bg-[#2C1D14] text-[#FAF3E6] font-bold border-t-2 border-[#C8A464]',
    subTableBoxClass: 'border border-[#D6C3A5] rounded-lg bg-white overflow-hidden mb-3',
    subTableTitleClass: 'bg-[#2C1D14] px-4 py-2 border-b border-[#C8A464] font-bold text-[#F1D58A] uppercase text-[10px] tracking-wider',
    subTotalRowClass: 'bg-[#F5EDE1] font-bold border-t-2 border-[#C8A464] text-[#2C1D14]',
    totalsCardClass: 'bg-[#F6EFE6] rounded-lg p-4 border border-[#D6C3A5] text-xs',
    grandTotalRowClass: 'rounded-lg bg-[#2C1D14] text-[#FAF3E6] border border-[#C8A464] px-3 py-2',
    grandTotalTextClass: 'text-[#F1D58A]',
    summaryBannerClass: 'mb-6 p-5 rounded-xl bg-[#2C1D14] text-[#FAF3E6] border-2 border-[#C8A464]',
    summaryTileClass: 'p-3 rounded-lg bg-[#3A261A] border border-[#C8A464]/40',
    summaryAccentClass: 'text-[#F1D58A]',
    infoCardClass: 'p-4 rounded-lg bg-white border border-[#D6C3A5] border-t-4 border-t-[#C8A464]',
    infoCardTitleClass: 'text-[#2C1D14]',
    termsCardClass: 'mb-6 text-[11px] text-[#4E3B2D] bg-[#F6EFE6] p-4 rounded-lg border border-[#D6C3A5]',
    sigGridClass: 'pt-6 border-t-2 border-[#C8A464] grid grid-cols-2 gap-6 text-xs',
    sigCardClass: 'p-3 bg-white rounded-lg border border-[#D6C3A5]',
    materialCardClass: 'p-3 rounded-lg bg-white border border-[#D6C3A5]',
  },
};

@Component({
  selector: 'app-preview-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  styles: [`
    @media print {
      @page { size: A4 portrait; margin: 10mm; }
      @page cover-page { size: A4 portrait; margin: 0; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
      body { margin: 0 !important; background: white !important; font-size: 10.5px !important; }
      .no-print { display: none !important; }
      .preview-outer { padding: 0 !important; min-height: 0 !important; background: white !important; }
      #quotation-printable { box-shadow: none !important; border: none !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; border-radius: 0 !important; }
      .pdf-cover-page { page: cover-page; break-after: page !important; page-break-after: always !important; height: 297mm !important; min-height: 297mm !important; border-radius: 0 !important; box-shadow: none !important; }
      .pdf-doc-body { padding: 0 !important; }
      .pdf-force-break { break-before: page !important; page-break-before: always !important; }
      .pdf-no-break { break-inside: avoid !important; page-break-inside: avoid !important; }
      .pdf-section-hdr { break-after: avoid !important; page-break-after: avoid !important; }
      #quotation-printable .overflow-x-auto { overflow: visible !important; }
      table { page-break-inside: auto; width: 100%; }
      tr, li { page-break-inside: avoid !important; break-inside: avoid !important; }
      thead { display: table-header-group; }
    }
    .pdf-no-break { break-inside: avoid; page-break-inside: avoid; }
    .pdf-section-hdr { break-after: avoid; page-break-after: avoid; }
  `],
  template: `
    <div class="preview-outer px-3 sm:px-5 py-6 min-h-screen" style="background:#f5f0e8">

      <!-- TOP ACTION BAR (No-print) -->
      <div class="no-print max-w-[960px] mx-auto mb-6 bg-white p-3.5 rounded-2xl shadow-sm border border-stone-200 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2 flex-wrap">
            <a [routerLink]="['/builder', projectId()]"
               class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-50 transition-colors flex items-center gap-1.5">
              <app-icon name="ArrowLeft" [size]="14" />
              <span>Back to Builder</span>
            </a>

            <!-- Status badge toggle -->
            <div class="flex items-center gap-1 bg-stone-100 p-1 rounded-lg">
              @for (s of statuses; track s) {
                <button
                  [class]="'px-2.5 py-1 text-xs font-semibold rounded transition-colors ' +
                    (project()?.status === s ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')"
                  (click)="setStatus(s)">
                  {{ s }}
                </button>
              }
            </div>

            <!-- Scope View Filter Tabs -->
            <div class="flex items-center gap-1 bg-stone-100 p-1 rounded-lg flex-wrap">
              <button (click)="previewFilter.set('ALL')"
                      [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                        (previewFilter() === 'ALL' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                All Scopes
              </button>
              @if (project()?.scopes?.falseCeiling) {
                <button (click)="previewFilter.set('CEILING')"
                        [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                          (previewFilter() === 'CEILING' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                  False Ceiling
                </button>
              }
              @if (hasManualWorksContent()) {
                <button (click)="previewFilter.set('MANUAL_WORKS')"
                        [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                          (previewFilter() === 'MANUAL_WORKS' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                  Manual Works
                </button>
              }
              <button (click)="previewFilter.set('MODULAR')"
                      [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                        (previewFilter() === 'MODULAR' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                Modular Woodwork
              </button>
              @if (project()?.scopes?.accessories && hasSelectedAccessories()) {
                <button (click)="previewFilter.set('ACCESSORIES')"
                        [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                          (previewFilter() === 'ACCESSORIES' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                  Accessories
                </button>
              }
              @if (project()?.scopes?.appliances && hasSelectedAppliances()) {
                <button (click)="previewFilter.set('APPLIANCES')"
                        [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                          (previewFilter() === 'APPLIANCES' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                  Appliances
                </button>
              }
              @if (project()?.scopes?.others && hasSelectedOthers()) {
                <button (click)="previewFilter.set('OTHERS')"
                        [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                          (previewFilter() === 'OTHERS' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                  Others
                </button>
              }
            </div>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <!-- Quotation GST selector -->
            @if (woodworkScope()) {
              <div class="flex items-center gap-1 bg-stone-100 p-1 rounded-lg text-xs">
                <span class="px-2 text-[11px] font-semibold text-stone-500">GST:</span>
                @for (g of [18, 0]; track g) {
                  <button (click)="setQuotationGst(g)"
                          [class]="'px-2 py-1 text-xs font-bold rounded transition-colors ' +
                            ((woodworkScope()?.gstPercent ?? 18) === g ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900')">
                    {{ g }}%
                  </button>
                }
              </div>
            }

            <!-- WhatsApp share -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors flex items-center gap-1.5"
              (click)="shareWhatsApp()"
              title="Share quotation via WhatsApp">
              <app-icon name="MessageCircle" [size]="14" />
              <span>WhatsApp</span>
            </button>

            <!-- Email share -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors flex items-center gap-1.5"
              (click)="shareEmail()"
              title="Share quotation via Email">
              <app-icon name="Mail" [size]="14" />
              <span>Email</span>
            </button>

            <!-- Excel BoQ Modal -->
            <button
              type="button"
              (click)="openBoqPreview()"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 transition-colors flex items-center gap-1.5"
              title="Preview multi-sheet Excel BoQ and export">
              <app-icon name="FileSpreadsheet" [size]="14" />
              <span>Excel BoQ</span>
            </button>

            <!-- Download PDF -->
            <button
              class="px-3.5 py-1.5 text-xs font-semibold rounded-lg text-white transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              [style.background]="themeStyles().dotColor"
              [disabled]="isGeneratingPdf()"
              (click)="downloadPdf()">
              <app-icon name="Download" [size]="14" />
              <span>{{ isGeneratingPdf() ? 'Generating PDF...' : 'Download PDF' }}</span>
            </button>

            <!-- Print -->
            <button
              class="p-1.5 rounded-lg border border-stone-300 text-stone-600 hover:bg-stone-50 transition-colors"
              (click)="printDoc()"
              title="Print Quotation">
              <app-icon name="Printer" [size]="16" />
            </button>
          </div>
        </div>

        <!-- Quality-Linked PDF Format Collection Bar -->
        <div class="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] font-bold uppercase tracking-wider text-stone-500">Quotation Theme:</span>
            <div class="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl flex-wrap">
              @for (theme of pdfThemes; track theme.id) {
                <button type="button"
                        (click)="setPdfTheme(theme.id)"
                        [class]="'px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 ' +
                          (selectedTheme() === theme.id
                            ? 'bg-stone-900 text-white shadow-sm'
                            : 'text-stone-600 hover:text-stone-900 hover:bg-white/80')"
                        [title]="theme.tagline + ' — ' + theme.bestFor">
                  <span class="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0" [style.background]="theme.dotColor"></span>
                  <span>{{ theme.label }}</span>
                </button>
              }
            </div>
          </div>

          <div class="flex items-center gap-2 text-[11px] text-stone-500">
            <span>{{ themeStyles().tagline }}</span>
            @if (!isThemeMatchingProjectQuality()) {
              <button type="button"
                      (click)="matchProjectQualityTheme()"
                      class="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100">
                Match {{ project()?.tier || 'Standard' }} Quality
              </button>
            } @else {
              <span class="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                Matched to {{ project()?.tier || 'Standard' }} Quality
              </span>
            }
          </div>
        </div>
      </div>

      <!-- QUOTATION DOCUMENT (A4 Portrait 1:1 Preview & PDF) -->
      <div id="quotation-printable" [class]="themeStyles().docShellClass">

        <!-- ============================================================== -->
        <!-- PAGE 1: QUALITY-THEMED COVER PAGE                              -->
        <!-- ============================================================== -->
        <section class="pdf-cover-page w-full relative overflow-hidden select-none"
                 style="aspect-ratio: 210 / 297;">
          @switch (selectedTheme()) {

            <!-- THEME 1: ECONOMY (Functional | Simple | Clear) -->
            @case ('ECONOMY') {
              <div class="w-full h-full flex flex-col justify-between p-10 relative isolate"
                   style="background:#E9EEF3; color:#1E293B;">
                <img src="assets/data/home.png" alt="" aria-hidden="true"
                     style="position:absolute; inset:0; z-index:-2; width:100%; height:100%; object-fit:cover; object-position:center;" />
                <div aria-hidden="true"
                     style="position:absolute; inset:0; z-index:-1; background:rgba(248,250,252,.58);"></div>
                <!-- Top Header Bar -->
                <div class="flex items-start justify-between border-b-2 border-slate-700 pb-4">
                  <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-lg bg-slate-800 text-white flex items-center justify-center font-serif font-bold text-lg">
                      LI
                    </div>
                    <div>
                      <p class="text-lg font-extrabold tracking-wide text-slate-900 leading-tight">{{ settings().companyName }}</p>
                      <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">{{ settings().companyTagline }}</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <span class="inline-block px-3 py-1 rounded bg-slate-800 text-white text-[10px] font-bold uppercase tracking-widest">
                      Economy Format
                    </span>
                    <p class="text-[11px] font-bold text-slate-700 mt-1">{{ project()?.quotationNumber || 'Draft' }}</p>
                  </div>
                </div>

                <!-- Center Hero & Architectural Image -->
                <div class="my-auto py-4 grid grid-cols-12 gap-6 items-center">
                  <div class="col-span-7 pr-2">
                    <p class="text-[10px] font-extrabold uppercase tracking-[0.25em] text-slate-500 mb-3">
                      Functional &nbsp;|&nbsp; Simple &nbsp;|&nbsp; Clear
                    </p>
                    <h1 class="text-5xl font-black text-slate-900 leading-[1.06] tracking-tight mb-4">
                      {{ clientQuotationTitle() }}
                    </h1>
                    <p class="text-sm font-medium text-slate-600 leading-relaxed mb-5">
                      {{ settings().companyTagline }} · Practical room-by-room Bill of Quantities with transparent rates and essential specifications.
                    </p>
                    <div class="w-16 h-1 bg-slate-800 mb-4"></div>
                    <p class="text-base font-bold text-slate-900">{{ project()?.name || 'Interior Design Project' }}</p>
                    <p class="text-xs text-slate-600 mt-0.5">{{ project()?.propertyType || 'Residential Interior' }}@if (project()?.carpetArea) { · {{ project()?.carpetArea }} sq. ft. }</p>
                  </div>

                </div>

                <!-- Bottom Prepared-For Cards & Contact -->
                <div>
                  <div class="grid grid-cols-2 gap-4 mb-4">
                    <div class="bg-white/95 p-4 rounded-lg border border-slate-300">
                      <p class="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 mb-1">PREPARED FOR</p>
                      <p class="text-sm font-bold text-slate-900">{{ project()?.client?.name || 'Valued Client' }}</p>
                      <p class="text-[11px] text-slate-600 mt-0.5">{{ project()?.client?.phone || '—' }} · {{ project()?.client?.email || '—' }}</p>
                      <p class="text-[11px] text-slate-500 mt-0.5">{{ project()?.client?.address || 'Hyderabad' }}</p>
                    </div>
                    <div class="bg-white/95 p-4 rounded-lg border border-slate-300">
                      <p class="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 mb-1">QUOTATION BRIEF</p>
                      <p class="text-sm font-bold text-slate-900">{{ formatCurrency(combinedTotals().combinedGrandTotal) }} <span class="text-[10px] font-normal text-slate-500">(Incl. GST)</span></p>
                      <p class="text-[11px] text-slate-600 mt-0.5">Date: {{ quotationDate() }} · Status: {{ project()?.status || 'Draft' }}</p>
                      <p class="text-[11px] text-slate-500 mt-0.5">Valid Until: {{ project()?.validUntil || '30 days' }} · Best For Rental &amp; Budget</p>
                    </div>
                  </div>
                  <div class="pt-3 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-600">
                    <span>{{ settings().companyAddress }}</span>
                    <span class="font-bold text-slate-800">GSTIN: {{ settings().companyGST }}</span>
                  </div>
                </div>
              </div>
            }

            <!-- THEME 2: STANDARD (Professional | Structured | Modern) -->
            @case ('STANDARD') {
              <div class="w-full h-full flex flex-col justify-between p-10 relative isolate"
                   style="background:#0F2744; color:#0F172A;">
                <img src="assets/data/Modular-work.png" alt="" aria-hidden="true"
                     style="position:absolute; inset:0; z-index:-2; width:100%; height:100%; object-fit:cover; object-position:center;" />
                <div aria-hidden="true"
                     style="position:absolute; inset:0; z-index:-1; background:linear-gradient(142deg, rgba(255,255,255,.48) 0%, rgba(248,250,252,.52) 45%, rgba(15,39,68,.76) 45.3%, rgba(21,52,89,.80) 100%);"></div>
                <!-- Top Brand Strip -->
                <div class="flex items-start justify-between">
                  <div class="flex items-center gap-3 bg-white rounded-xl p-4 shadow-sm border border-slate-200">
                    <div class="w-12 h-12 rounded-xl bg-[#0F2744] text-white flex items-center justify-center font-serif font-bold text-lg shadow-sm">
                      LI
                    </div>
                    <div>
                      <p class="text-xl font-extrabold tracking-wide text-[#0F2744] leading-tight">{{ settings().companyName }}</p>
                      <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">{{ settings().companyTagline }}</p>
                    </div>
                  </div>
                  <div class="text-right bg-white rounded-xl p-4 shadow-sm border border-slate-200">
                    <span class="inline-block px-3 py-1 rounded-md bg-[#0F2744] text-white text-[10px] font-bold uppercase tracking-widest">
                      Standard Series
                    </span>
                    <p class="text-[11px] font-bold text-[#0F2744] mt-1">Ref: {{ project()?.quotationNumber || 'Draft' }}</p>
                    <p class="text-[10px] text-slate-500">Status: {{ project()?.status || 'Draft' }}</p>
                  </div>
                </div>

                <!-- Hero Typography + Framed Architectural Living Visual -->
                <div class="my-auto py-4 grid grid-cols-12 gap-6 items-center">
                  <div class="col-span-6 bg-white/95 rounded-xl p-6 shadow-md border-l-4 border-[#0F2744]">
                    <p class="text-[10px] font-extrabold uppercase tracking-[0.22em] text-sky-700 mb-2">
                      Professional &nbsp;|&nbsp; Structured &nbsp;|&nbsp; Modern
                    </p>
                    <h1 class="text-4xl font-black text-[#0F2744] leading-[1.08] mb-3">
                      {{ clientQuotationTitle() }}
                    </h1>
                    <div class="w-14 h-1 bg-sky-600 mb-3"></div>
                    <p class="text-xs text-slate-600 leading-relaxed mb-4">
                      Comprehensive modern specification &amp; room-wise modular proposal tailored for complete residential execution.
                    </p>
                    <p class="text-sm font-extrabold text-[#0F2744]">{{ project()?.name || 'Interior Design Project' }}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5">{{ project()?.propertyType || '2BHK / 3BHK Residence' }}@if (project()?.carpetArea) { · {{ project()?.carpetArea }} sq. ft. }</p>
                  </div>

                </div>

                <!-- Dossier Grid on Navy Zone -->
                <div>
                  <div class="grid grid-cols-2 gap-4 mb-4">
                    <div class="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
                      <p class="text-[9px] font-extrabold uppercase tracking-widest text-[#0F2744] mb-1">CLIENT INFORMATION</p>
                      <p class="text-sm font-bold text-slate-900">{{ project()?.client?.name || 'Valued Client' }}</p>
                      <p class="text-[11px] text-slate-600 mt-0.5">Phone: {{ project()?.client?.phone || '—' }}</p>
                      <p class="text-[11px] text-slate-600">Email: {{ project()?.client?.email || '—' }}</p>
                      <p class="text-[11px] text-slate-500 mt-0.5">Site: {{ project()?.client?.address || 'Hyderabad' }}</p>
                    </div>
                    <div class="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
                      <p class="text-[9px] font-extrabold uppercase tracking-widest text-[#0F2744] mb-1">PROPOSAL OVERVIEW</p>
                      <p class="text-sm font-bold text-[#0F2744]">Total: {{ formatCurrency(combinedTotals().combinedGrandTotal) }}</p>
                      @if (combinedTotals().savingsAmount > 0) {
                        <p class="text-[11px] font-bold text-emerald-700 mt-0.5">Client Savings: {{ formatCurrency(combinedTotals().savingsAmount) }}</p>
                      }
                      <p class="text-[11px] text-slate-600 mt-0.5">Quality Spec: {{ project()?.tier || 'Standard' }}</p>
                      <p class="text-[11px] text-slate-500 mt-0.5">Issued: {{ quotationDate() }} · Valid: {{ project()?.validUntil || '30 days' }}</p>
                    </div>
                  </div>
                  <div class="pt-3 border-t border-white/20 flex items-center justify-between text-[10px] text-slate-200">
                    <span>{{ settings().companyAddress }}</span>
                    <span class="font-bold text-white">{{ settings().companyPhone }} · GSTIN {{ settings().companyGST }}</span>
                  </div>
                </div>
              </div>
            }

            <!-- THEME 3: PREMIUM (Elegant | Detailed | Sophisticated) -->
            @case ('PREMIUM') {
              <div class="w-full h-full flex flex-col justify-between p-10 relative"
                   style="background: linear-gradient(175deg, #F3ECE3 0%, #E7D9C8 100%); color: #3D2E22;">
                <!-- Outer hairline bronze border -->
                <div class="absolute inset-4 border border-[#B99D82] pointer-events-none rounded-lg"></div>

                <!-- Header Banner -->
                <div class="relative z-10 flex items-center justify-between border-b border-[#B99D82] pb-4">
                  <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-lg flex items-center justify-center font-serif text-white font-bold text-base shadow-xs"
                         style="background: linear-gradient(135deg, #8C6B4A 0%, #5A412D 100%);">
                      LI
                    </div>
                    <div>
                      <p class="font-serif text-xl font-bold tracking-wide text-[#3D2E22] leading-tight">{{ settings().companyName }}</p>
                      <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-[#7C5D43]">Interiors Pvt Ltd · Premium Series</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <span class="inline-block px-3 py-1 rounded-full bg-[#6F5239] text-[#FAF5EE] text-[10px] font-bold uppercase tracking-widest">
                      Premium Collection
                    </span>
                    <p class="text-[11px] font-semibold text-[#5A412D] mt-1">{{ project()?.quotationNumber || 'Draft' }}</p>
                  </div>
                </div>

                <!-- Sculptural Editorial Arch + Heading -->
                <div class="relative z-10 my-auto py-3 grid grid-cols-12 gap-7 items-center">
                  <div class="col-span-6">
                    <p class="text-[10px] font-bold uppercase tracking-[0.24em] text-[#7C5D43] mb-3">
                      Elegant &nbsp;|&nbsp; Detailed &nbsp;|&nbsp; Sophisticated
                    </p>
                    <h1 class="font-serif text-4xl font-semibold text-[#3D2E22] leading-[1.12] mb-4">
                      {{ clientQuotationTitle() }}
                    </h1>
                    <div class="w-16 h-0.5 bg-[#8C6B4A] mb-4"></div>
                    <p class="text-xs text-[#5C493A] leading-relaxed mb-4">
                      Curated architectural surfaces, precision soft-close hardware, and custom residential woodworking crafted to elevate everyday spaces.
                    </p>
                    <div class="bg-white/80 border border-[#CBB6A0] rounded-lg px-4 py-3">
                      <p class="text-[9px] font-bold uppercase tracking-widest text-[#7C5D43]">RESIDENCE PROPOSAL</p>
                      <p class="text-sm font-bold text-[#3D2E22] mt-0.5">{{ project()?.name || 'Premium Residence' }}</p>
                      <p class="text-[11px] text-[#6B5443] mt-0.5">{{ project()?.propertyType || 'Complete Home Interiors' }}@if (project()?.carpetArea) { · {{ project()?.carpetArea }} sq. ft. }</p>
                    </div>
                  </div>

                  <div class="col-span-6 flex justify-center">
                    <div class="w-full p-2.5 bg-[#FAF5EE] border-2 border-[#CBB6A0] shadow-lg"
                         style="border-radius: 170px 170px 14px 14px;">
                      <div class="w-full aspect-[4/5]"
                           style="border-radius: 162px 162px 10px 10px; background-image: url('assets/data/home.png'); background-size: cover; background-position: center;">
                        <img src="assets/data/home.png" alt="Premium living interior" class="sr-only" />
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Client & Studio Brief + Footer -->
                <div class="relative z-10">
                  <div class="grid grid-cols-2 gap-4 mb-4">
                    <div class="bg-[#FAF5EE]/95 border border-[#CBB6A0] rounded-lg p-4">
                      <p class="text-[9px] font-bold uppercase tracking-widest text-[#7C5D43] mb-1">PREPARED FOR</p>
                      <p class="text-sm font-bold text-[#3D2E22]">{{ project()?.client?.name || 'Valued Client' }}</p>
                      <p class="text-[11px] text-[#5C493A] mt-0.5">{{ project()?.client?.phone || '—' }} · {{ project()?.client?.email || '—' }}</p>
                      <p class="text-[11px] text-[#6B5443] mt-0.5">{{ project()?.client?.address || 'Hyderabad' }}</p>
                    </div>
                    <div class="bg-[#FAF5EE]/95 border border-[#CBB6A0] rounded-lg p-4">
                      <p class="text-[9px] font-bold uppercase tracking-widest text-[#7C5D43] mb-1">COMMERCIAL HIGHLIGHTS</p>
                      <p class="text-sm font-bold text-[#3D2E22]">Investment: {{ formatCurrency(combinedTotals().combinedGrandTotal) }}</p>
                      <p class="text-[11px] text-[#5C493A] mt-0.5">
                        @if (combinedTotals().savingsAmount > 0) {
                          Savings: {{ formatCurrency(combinedTotals().savingsAmount) }} ·
                        }
                        Spec: {{ project()?.tier || 'Premium' }}
                      </p>
                      <p class="text-[11px] text-[#6B5443] mt-0.5">Date: {{ quotationDate() }} · Studio: {{ project()?.client?.designerName || 'LA ITALIYA Design Studio' }}</p>
                    </div>
                  </div>
                  <div class="pt-3 border-t border-[#B99D82] flex items-center justify-between text-[10px] text-[#5C493A]">
                    <span>{{ settings().companyAddress }}</span>
                    <span class="font-bold text-[#3D2E22]">{{ settings().companyPhone }} · GSTIN: {{ settings().companyGST }}</span>
                  </div>
                </div>
              </div>
            }

            <!-- THEME 4: LUXURY (Exclusive | Experiential | Bespoke — "The Art of Living") -->
            @case ('LUXURY') {
              <div class="w-full h-full flex flex-col justify-between p-10 relative"
                   style="background: linear-gradient(155deg, #21140C 0%, #3A2518 55%, #24160E 100%); color: #FAF3E6;">
                <!-- Double Champagne-Gold Inset Frame -->
                <div class="absolute inset-4 border border-[#C8A464]/70 pointer-events-none"></div>
                <div class="absolute inset-5 border border-[#C8A464]/30 pointer-events-none"></div>

                <!-- Top Brand Header -->
                <div class="relative z-10 flex items-start justify-between border-b border-[#C8A464]/45 pb-4 px-2">
                  <div class="flex items-center gap-3.5">
                    <img src="assets/data/Logo-1.jpeg" alt="LA ITALIYA" class="h-11 max-w-[160px] object-contain rounded border border-[#C8A464]/40" />
                    <div>
                      <p class="text-[9px] font-bold uppercase tracking-[0.26em] text-[#D4AF37]">Signature Bespoke Dossier</p>
                      <p class="text-[11px] text-[#E8D9C5] mt-0.5">{{ settings().companyTagline }}</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <span class="inline-block px-3 py-1 rounded bg-[#C8A464] text-[#21140C] text-[10px] font-extrabold uppercase tracking-widest">
                      Luxury Atelier
                    </span>
                    <p class="text-[11px] font-bold text-[#F1D58A] mt-1">{{ project()?.quotationNumber || 'Draft' }}</p>
                  </div>
                </div>

                <!-- Center Editorial Feature ("The Art of Living") + Arched Lounge Visual -->
                <div class="relative z-10 my-auto py-3 px-2 grid grid-cols-12 gap-6 items-center">
                  <div class="col-span-6">
                    <p class="text-[10px] font-bold uppercase tracking-[0.24em] text-[#D4AF37] mb-3">
                      Exclusive &nbsp;|&nbsp; Experiential &nbsp;|&nbsp; Bespoke
                    </p>
                    <h1 class="font-serif text-5xl font-medium text-[#FAF3E6] leading-[1.06] mb-3">
                      {{ clientQuotationTitle() }}
                    </h1>
                    <p class="font-serif text-lg text-[#D4AF37] tracking-wide mb-4">
                      The Art of Living · Bespoke Interiors
                    </p>
                    <div class="w-16 h-0.5 bg-[#C8A464] mb-4"></div>
                    <p class="text-xs text-[#DFD2C0] leading-relaxed mb-4">
                      A signature presentation combining architectural design, material storytelling, European hardware craft, and a comprehensive commercial proposal.
                    </p>
                    <p class="text-sm font-bold text-[#FAF3E6]">{{ project()?.name || 'Flagship Residence' }}</p>
                    <p class="text-[11px] text-[#C8A464] mt-0.5">{{ project()?.propertyType || 'Luxury Villa / Flagship Home' }}@if (project()?.carpetArea) { · {{ project()?.carpetArea }} sq. ft. }</p>
                  </div>

                  <div class="col-span-6">
                    <div class="p-2 bg-[#2C1D14] border-2 border-[#C8A464]"
                         style="border-radius: 170px 170px 12px 12px;">
                      <div class="w-full aspect-[4/5]"
                           style="border-radius: 160px 160px 8px 8px; background-image: url('assets/data/Modular-work.png'); background-size: cover; background-position: center;">
                        <img src="assets/data/Modular-work.png" alt="Luxury architectural showcase" class="sr-only" />
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Client Dossier & Commercial Highlight -->
                <div class="relative z-10 px-2">
                  <div class="grid grid-cols-2 gap-4 mb-4">
                    <div class="p-4 rounded border border-[#C8A464]/45 bg-[#3A2518]/80">
                      <p class="text-[9px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] mb-1">CLIENT DOSSIER</p>
                      <p class="text-sm font-bold text-[#FAF3E6]">{{ project()?.client?.name || 'Valued Client' }}</p>
                      <p class="text-[11px] text-[#DFD2C0] mt-0.5">{{ project()?.client?.phone || '—' }} · {{ project()?.client?.email || '—' }}</p>
                      <p class="text-[11px] text-[#CBB89D] mt-0.5">{{ project()?.client?.address || 'Hyderabad' }}</p>
                    </div>
                    <div class="p-4 rounded border border-[#C8A464]/45 bg-[#3A2518]/80">
                      <p class="text-[9px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] mb-1">COMMERCIAL PROPOSAL</p>
                      <p class="text-sm font-bold text-[#F1D58A]">{{ formatCurrency(combinedTotals().combinedGrandTotal) }} <span class="text-[10px] font-normal text-[#DFD2C0]">(Consolidated)</span></p>
                      @if (combinedTotals().savingsAmount > 0) {
                        <p class="text-[11px] font-semibold text-emerald-300 mt-0.5">Privileged Savings: {{ formatCurrency(combinedTotals().savingsAmount) }}</p>
                      }
                      <p class="text-[11px] text-[#CBB89D] mt-0.5">Date: {{ quotationDate() }} · Valid Until: {{ project()?.validUntil || '30 days' }}</p>
                    </div>
                  </div>
                  <div class="pt-3 border-t border-[#C8A464]/40 flex items-center justify-between text-[10px] text-[#CBB89D]">
                    <span>{{ settings().companyAddress }}</span>
                    <span class="font-bold text-[#F1D58A]">{{ settings().companyEmail }} · GSTIN: {{ settings().companyGST }}</span>
                  </div>
                </div>
              </div>
            }
          }
        </section>

        <!-- ============================================================== -->
        <!-- DOCUMENT BODY (PAGES 2..N IN PREVIEW & MULTI-PAGE PDF)         -->
        <!-- ============================================================== -->
        <div class="pdf-doc-body p-5 sm:p-8 text-xs">

          <!-- SCOPE OF WORK & INVESTMENT OVERVIEW CARDS -->
          <ng-template #scopeInvestmentSummary>
              @if (previewFilter() === 'ALL') {
                <div [class]="themeStyles().summaryBannerClass + ' pdf-no-break'">
                <div class="flex items-center justify-between pb-2.5 border-b border-white/15 mb-3">
                  <h3 [class]="'text-xs font-bold uppercase tracking-wider ' + themeStyles().summaryAccentClass">
                    Scope of Work &amp; Investment Summary
                  </h3>
                  <span class="text-[10px] opacity-80">Consolidated Multi-Scope Overview</span>
                </div>

                <div class="grid grid-cols-3 gap-2.5 mb-3 text-xs">
                  <div [class]="themeStyles().summaryTileClass">
                    <span class="text-[10px] opacity-75">1. False Ceiling</span>
                    @if (project()?.scopes?.falseCeiling) {
                      <p class="text-sm font-extrabold mt-0.5">{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</p>
                      <p class="text-[10px] opacity-75">{{ falseCeilingScope()?.totalBillableSft || 0 }} sft + {{ previewCeilingTotalRft() }} rft</p>
                    } @else {
                      <p class="text-xs font-semibold opacity-60 mt-1">Not Selected</p>
                    }
                  </div>
                  <div [class]="themeStyles().summaryTileClass">
                    <span class="text-[10px] opacity-75">2. Manual Works</span>
                    @if (hasManualWorksContent()) {
                      <p class="text-sm font-extrabold mt-0.5">{{ formatCurrency(manualWorksScope()?.grandTotalDiscounted || 0) }}</p>
                      @if ((manualWorksScope()?.grandTotalStandard ?? 0) > (manualWorksScope()?.grandTotalDiscounted ?? 0)) {
                        <p class="text-[10px] opacity-65 line-through">{{ formatCurrency(manualWorksScope()!.grandTotalStandard) }}</p>
                      }
                    } @else {
                      <p class="text-xs font-semibold opacity-60 mt-1">Not Selected</p>
                    }
                  </div>
                  <div [class]="themeStyles().summaryTileClass">
                    <span class="text-[10px] opacity-75">3. Modular Woodwork</span>
                    <p class="text-sm font-extrabold mt-0.5">{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</p>
                    @if ((woodworkScope()?.grandTotalStandard ?? 0) > (woodworkScope()?.grandTotalDiscounted ?? 0)) {
                      <p class="text-[10px] opacity-65 line-through">{{ formatCurrency(woodworkScope()!.grandTotalStandard) }}</p>
                    }
                  </div>
                  <div [class]="themeStyles().summaryTileClass">
                    <span class="text-[10px] opacity-75">4. Accessories</span>
                    @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                      <p class="text-sm font-extrabold mt-0.5">{{ formatCurrency(accessoryScope()?.total || 0) }}</p>
                      <p class="text-[10px] opacity-75">{{ selectedAccessories().length }} items selected</p>
                    } @else {
                      <p class="text-xs font-semibold opacity-60 mt-1">Not Selected</p>
                    }
                  </div>
                  <div [class]="themeStyles().summaryTileClass">
                    <span class="text-[10px] opacity-75">5. Appliances</span>
                    @if (project()?.scopes?.appliances && (appliancesScope()?.total || 0) > 0) {
                      <p class="text-sm font-extrabold mt-0.5">{{ formatCurrency(appliancesScope()?.total || 0) }}</p>
                      <p class="text-[10px] opacity-75">{{ selectedAppliances().length }} items selected</p>
                    } @else {
                      <p class="text-xs font-semibold opacity-60 mt-1">Not Selected</p>
                    }
                  </div>
                  <div [class]="themeStyles().summaryTileClass">
                    <span class="text-[10px] opacity-75">6. Others</span>
                    @if (project()?.scopes?.others && (othersScope()?.total || 0) > 0) {
                      <p class="text-sm font-extrabold mt-0.5">{{ formatCurrency(othersScope()?.total || 0) }}</p>
                      <p class="text-[10px] opacity-75">{{ selectedOthers().length }} items selected</p>
                    } @else {
                      <p class="text-xs font-semibold opacity-60 mt-1">Not Selected</p>
                    }
                  </div>
                </div>

                <div class="pt-2.5 border-t border-white/15 flex items-center justify-between">
                  <div>
                    <span class="text-[10px] uppercase font-bold opacity-80">Total Consolidated Quotation Value</span>
                    <div class="flex items-baseline gap-2.5">
                      <span [class]="'text-xl font-extrabold ' + themeStyles().summaryAccentClass">
                        {{ formatCurrency(combinedTotals().combinedGrandTotal) }}
                      </span>
                      @if (combinedTotals().savingsAmount > 0) {
                        <span class="text-xs opacity-65 line-through">{{ formatCurrency(combinedTotals().combinedStandardTotal) }}</span>
                      }
                    </div>
                  </div>
                  @if (combinedTotals().savingsAmount > 0) {
                    <span class="px-3 py-1 rounded-lg bg-emerald-900/70 border border-emerald-400/40 text-emerald-200 font-bold text-xs">
                      You Save {{ formatCurrency(combinedTotals().savingsAmount) }}
                    </span>
                  }
                </div>
                </div>
              }
            </ng-template>

          <!-- REUSABLE WORK SCOPE SECTION (MANUAL WORKS & MODULAR WOODWORK) -->
          <ng-template #workScopePrintSection let-ws let-title="title" let-addonLines="addonLines" let-includeClientNote="includeClientNote" let-grandLabel="grandLabel" let-baseLabel="baseLabel" let-addonsTotalLabel="addonsTotalLabel" let-preTaxTotalLabel="preTaxTotalLabel">
            @if (ws) {
              <div class="mb-7">
                <div [class]="themeStyles().sectionHdrClass">
                  <div class="flex items-center gap-2">
                    <span [class]="themeStyles().sectionDotClass"></span>
                    <h3 [class]="themeStyles().sectionTitleClass">{{ title }}</h3>
                  </div>
                  <div class="flex items-center gap-2.5">
                    @if (ws.grandTotalStandard > ws.grandTotalDiscounted) {
                      <span class="text-xs opacity-70 line-through">{{ formatCurrency(ws.grandTotalStandard) }}</span>
                    }
                    <span [class]="'text-sm font-extrabold px-2.5 py-0.5 rounded ' + themeStyles().sectionBadgeBgClass + ' ' + themeStyles().sectionBadgeTextClass">
                      {{ formatCurrency(ws.grandTotalDiscounted) }}
                    </span>
                  </div>
                </div>

                <!-- Main Work BoQ Table -->
                <div [class]="themeStyles().tableBoxClass + ' !overflow-hidden'">
                  <div class="overflow-x-auto">
                  <table class="w-full text-left text-[11px]">
                    <thead [class]="themeStyles().tableHeadClass">
                      <tr>
                        <th class="py-2 px-2 w-7">#</th>
                        <th class="py-2 px-2.5">Product &amp; Specification</th>
                        <th class="py-2 px-2 w-[74px]">Quality</th>
                        <th class="py-2 px-2 w-[112px]">Finish</th>
                        <th class="py-2 px-2 w-[84px] text-center">Size (ft)</th>
                        <th class="py-2 px-2.5 w-[82px] text-right">Standard</th>
                        <th class="py-2 px-2.5 w-[86px] text-right font-bold">Discounted</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-stone-100">
                      @for (room of ws.rooms; track room.id) {
                        @if (hasVisibleWorkRoom(room)) {
                          <tr [class]="themeStyles().roomRowClass">
                            <td colspan="5" class="py-2 px-2.5 font-bold uppercase text-[10.5px] tracking-wider">
                              {{ room.name }}
                            </td>
                            <td class="py-2 px-2.5 text-right opacity-75 font-semibold">{{ formatCurrency(room.subtotalStandard) }}</td>
                            <td class="py-2 px-2.5 text-right font-extrabold">{{ formatCurrency(room.subtotalDiscounted) }}</td>
                          </tr>

                          @for (group of room.groups; track group.id) {
                            @if (group.items.length > 0 && (group.subtotalStandard > 0 || group.subtotalDiscounted > 0)) {
                              <tr [class]="themeStyles().groupRowClass">
                                <td class="py-1.5 px-2"></td>
                                <td colspan="4" class="py-1.5 px-2.5 font-bold text-[11px]">
                                  <span class="uppercase tracking-wide">▪ {{ group.name }}</span>
                                  @if ((group.discountPercent ?? 0) > 0) {
                                    <span class="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                      {{ group.discountPercent }}% OFF
                                    </span>
                                  }
                                </td>
                                <td class="py-1.5 px-2.5 text-right font-medium opacity-75">{{ formatCurrency(group.subtotalStandard) }}</td>
                                <td class="py-1.5 px-2.5 text-right font-extrabold">{{ formatCurrency(group.subtotalDiscounted) }}</td>
                              </tr>

                              @for (item of group.items; track item.id; let iIdx = $index) {
                                @if (item.standardPrice > 0 || item.discountedPrice > 0) {
                                  <tr>
                                    <td class="py-2 px-2 text-stone-400 font-mono text-[10px]">{{ iIdx + 1 }}</td>
                                    <td class="py-2 px-2.5">
                                      <p class="font-semibold text-stone-900 leading-snug">
                                        {{ item.product }}
                                        @if (item.hinges) {
                                          <span class="ml-1 text-[9px] px-1.5 py-0.5 rounded font-semibold"
                                                [class]="isSaliceHingeItem(item) ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-700'">
                                            {{ isSaliceHingeItem(item) ? 'Salice' : 'Hettich' }}
                                          </span>
                                        }
                                      </p>
                                      <p class="mt-0.5 text-stone-500 text-[10px] leading-snug">{{ workItemDescription(item) }}</p>
                                    </td>
                                    <td class="py-2 px-2 text-stone-600 text-[10.5px] font-medium">{{ item.quality || project()?.tier || 'Standard' }}</td>
                                    <td class="py-2 px-2 text-stone-700 font-medium">{{ item.finish }}</td>
                                    <td class="py-2 px-2 text-center text-stone-600 tabular-nums">
                                      <span>{{ item.width }} × {{ item.height }}</span>
                                      <span class="block text-[9.5px] text-stone-400">{{ item.area | number:'1.1-2' }} {{ item.unitType || 'sft' }}</span>
                                    </td>
                                    <td class="py-2 px-2.5 text-right text-stone-500 tabular-nums">{{ formatCurrency(item.standardPrice) }}</td>
                                    <td class="py-2 px-2.5 text-right font-bold text-stone-900 tabular-nums">{{ formatCurrency(item.discountedPrice) }}</td>
                                  </tr>
                                }
                              }
                            }
                          }
                        }
                      }
                      <!-- Base Subtotal Row -->
                      <tr [class]="themeStyles().subtotalRowClass">
                        <td colspan="5" class="py-2.5 px-3 font-extrabold uppercase text-[10.5px] tracking-wider">{{ baseLabel }}</td>
                        <td class="py-2.5 px-2.5 text-right text-[10.5px] opacity-70 line-through">{{ formatCurrency(ws.subtotalStandard) }}</td>
                        <td class="py-2.5 px-2.5 text-right font-extrabold text-xs">{{ formatCurrency(ws.subtotalDiscounted) }}</td>
                      </tr>
                    </tbody>
                  </table>
                  </div>

                <!-- Work Add-ons Table (Sequential numbering + Spec) -->
                <div class="pdf-no-break">
                  <div [class]="themeStyles().subTableTitleClass + ' flex items-center gap-2'">
                    <span [class]="'px-2 py-0.5 rounded text-[9px] font-extrabold ' + themeStyles().sectionBadgeBgClass + ' ' + themeStyles().sectionBadgeTextClass">
                      ADD-ONS
                    </span>
                    <span>Hardware / Installation Charges</span>
                  </div>
                  <div class="overflow-x-auto">
                  <table class="w-full text-left text-[11px]">
                    <tbody class="divide-y divide-stone-100">
                      @for (line of getVisibleAddons(addonLines); track line.id; let idx = $index) {
                        <tr>
                          <td class="py-2 px-3.5 text-stone-800 font-medium">{{ idx + 1 }}. {{ line.label }}</td>
                          <td class="py-2 px-3 text-stone-500 text-[10px]">{{ formatAddonSpec(line) }}</td>
                          <td class="py-2 px-3.5 text-right font-semibold text-stone-900 tabular-nums">{{ formatCurrency(line.total) }}</td>
                        </tr>
                      }
                      @if (includeClientNote) {
                        <tr>
                          <td class="py-2 px-3.5 text-stone-600">Counter top, granite, dado tiles</td>
                          <td class="py-2 px-3 text-stone-400 italic text-[10px]">Client scope / Civil contractor</td>
                          <td class="py-2 px-3.5 text-right text-stone-400">Client scope (₹0)</td>
                        </tr>
                      }
                      <tr [class]="themeStyles().subTotalRowClass">
                        <td colspan="2" class="py-2 px-3.5 uppercase text-[10.5px]">{{ addonsTotalLabel }}</td>
                        <td class="py-2 px-3.5 text-right font-extrabold tabular-nums">{{ formatCurrency(ws.extrasTotal) }}</td>
                      </tr>
                    </tbody>
                  </table>
                  </div>
                </div>
                </div>

                <!-- Scope Tax & Grand Total Summary Card -->
                <div [class]="themeStyles().totalsCardClass + ' pdf-no-break'">
                  <div class="space-y-1.5">
                    <div class="flex justify-between">
                      <span class="opacity-80">{{ preTaxTotalLabel }}</span>
                      <div class="space-x-3 tabular-nums">
                        @if (ws.totalStandard > ws.totalDiscounted) {
                          <span class="opacity-55 line-through">{{ formatCurrency(ws.totalStandard) }}</span>
                        }
                        <span class="font-bold">{{ formatCurrency(ws.totalDiscounted) }}</span>
                      </div>
                    </div>
                    <div class="flex justify-between">
                      <span class="opacity-80">GST ({{ ws.gstPercent }}%):</span>
                      <div class="space-x-3 tabular-nums">
                        @if (ws.gstStandard > ws.gstDiscounted) {
                          <span class="opacity-55 line-through">{{ formatCurrency(ws.gstStandard) }}</span>
                        }
                        <span class="font-bold">{{ formatCurrency(ws.gstDiscounted) }}</span>
                      </div>
                    </div>
                    <div [class]="'flex justify-between items-center text-sm font-extrabold mt-1 ' + themeStyles().grandTotalRowClass">
                      <span>{{ grandLabel }}</span>
                      <div class="space-x-3 tabular-nums">
                        @if (ws.grandTotalStandard > ws.grandTotalDiscounted) {
                          <span class="text-xs opacity-65 line-through font-normal">{{ formatCurrency(ws.grandTotalStandard) }}</span>
                        }
                        <span [class]="'text-base font-extrabold ' + themeStyles().grandTotalTextClass">{{ formatCurrency(ws.grandTotalDiscounted) }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            }
          </ng-template>

          <!-- REUSABLE CATALOG SCOPE SECTION (ACCESSORIES / APPLIANCES / OTHERS) -->
          <ng-template #catalogScopePrintSection let-items let-title="title" let-totalLabel="totalLabel" let-scopeTotal="scopeTotal" let-scopeStandardTotal="scopeStandardTotal" let-discountPercent="discountPercent">
            <div class="mb-7 pdf-no-break">
              <div [class]="themeStyles().sectionHdrClass">
                <div class="flex items-center gap-2">
                  <span [class]="themeStyles().sectionDotClass"></span>
                  <h3 [class]="themeStyles().sectionTitleClass">{{ title }}</h3>
                </div>
                <div class="flex items-center gap-2.5">
                  @if (scopeStandardTotal > scopeTotal) {
                    <span class="text-xs opacity-70 line-through">{{ formatCurrency(scopeStandardTotal) }}</span>
                  }
                  <span [class]="'text-sm font-extrabold px-2.5 py-0.5 rounded ' + themeStyles().sectionBadgeBgClass + ' ' + themeStyles().sectionBadgeTextClass">
                    {{ formatCurrency(scopeTotal) }}
                  </span>
                </div>
              </div>

              <div [class]="themeStyles().tableBoxClass">
                <table class="w-full text-left text-[11px]">
                  <thead [class]="themeStyles().tableHeadClass">
                    <tr>
                      <th class="py-2 px-2.5 w-7">#</th>
                      <th class="py-2 px-3">Item &amp; Specification</th>
                      <th class="py-2 px-3 w-[160px]">Brand &amp; Model</th>
                      <th class="py-2 px-2.5 text-right w-20">Rate (₹)</th>
                      <th class="py-2 px-2 text-center w-14">Qty</th>
                      <th class="py-2 px-3 text-right w-24 font-bold">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (acc of items; track acc.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-2.5 text-stone-400 font-mono text-[10px]">{{ idx + 1 }}</td>
                        <td class="py-2 px-3">
                          <p class="font-bold text-stone-900">{{ acc.name }}</p>
                          @if (acc.description) {
                            <p class="mt-0.5 text-[10px] text-stone-500 leading-snug">{{ acc.description }}</p>
                          }
                        </td>
                        <td class="py-2 px-3">
                          @if (acc.brand || acc.model) {
                            <p class="font-semibold text-stone-800">{{ acc.brand || '—' }}</p>
                            @if (acc.model) {
                              <p class="text-[10px] text-stone-500">{{ acc.model }}</p>
                            }
                          } @else {
                            <span class="text-stone-400">Standard</span>
                          }
                        </td>
                        <td class="py-2 px-2.5 text-right text-stone-600 tabular-nums">₹{{ acc.rate.toLocaleString('en-IN') }}</td>
                        <td class="py-2 px-2 text-center font-bold text-stone-900 tabular-nums">{{ acc.quantity }}</td>
                        <td class="py-2 px-3 text-right font-extrabold text-stone-900 tabular-nums">{{ formatCurrency(acc.total) }}</td>
                      </tr>
                    }
                    @if ((discountPercent || 0) > 0 && scopeStandardTotal > scopeTotal) {
                      <tr class="bg-stone-50 text-stone-700 border-t border-stone-200">
                        <td colspan="5" class="py-1.5 px-3 font-semibold">Subtotal before discount:</td>
                        <td class="py-1.5 px-3 text-right line-through text-stone-400 tabular-nums">{{ formatCurrency(scopeStandardTotal) }}</td>
                      </tr>
                      <tr class="bg-emerald-50 text-emerald-800">
                        <td colspan="5" class="py-1.5 px-3 font-semibold">Scope Discount ({{ discountPercent }}%):</td>
                        <td class="py-1.5 px-3 text-right font-bold tabular-nums">-{{ formatCurrency(scopeStandardTotal - scopeTotal) }}</td>
                      </tr>
                    }
                    <tr [class]="themeStyles().subTotalRowClass">
                      <td colspan="5" class="py-2 px-3 uppercase text-[10.5px]">{{ totalLabel }}</td>
                      <td class="py-2 px-3 text-right font-extrabold text-sm tabular-nums">{{ formatCurrency(scopeTotal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </ng-template>

          <!-- ============================================================== -->
          <!-- 1. FALSE CEILING SECTION                                       -->
          <!-- ============================================================== -->
          @if ((previewFilter() === 'ALL' || previewFilter() === 'CEILING') && project()?.scopes?.falseCeiling && falseCeilingScope()) {
            <div class="mb-7">
              <div [class]="themeStyles().sectionHdrClass">
                <div class="flex items-center gap-2">
                  <span [class]="themeStyles().sectionDotClass"></span>
                  <h3 [class]="themeStyles().sectionTitleClass">Scope 1: False Ceiling Quotation</h3>
                </div>
                <div class="flex items-center gap-2.5">
                  @if ((falseCeilingScope()!.grandTotalStandard ?? falseCeilingScope()!.grandTotal) > falseCeilingScope()!.grandTotal) {
                    <span class="text-xs opacity-70 line-through">{{ formatCurrency(falseCeilingScope()!.grandTotalStandard!) }}</span>
                  }
                  <span [class]="'text-sm font-extrabold px-2.5 py-0.5 rounded ' + themeStyles().sectionBadgeBgClass + ' ' + themeStyles().sectionBadgeTextClass">
                    {{ formatCurrency(falseCeilingScope()!.grandTotal) }}
                  </span>
                </div>
              </div>

              <!-- Ceiling Rooms Table -->
              <div [class]="themeStyles().tableBoxClass + ' !overflow-hidden'">
                <div class="overflow-x-auto">
                <table class="w-full text-left text-[11px]">
                  <thead [class]="themeStyles().tableHeadClass">
                    <tr>
                      <th class="py-2 px-2.5 w-7">#</th>
                      <th class="py-2 px-2.5">Room Space &amp; Description</th>
                      <th class="py-2 px-2 text-center w-14">L (ft)</th>
                      <th class="py-2 px-2 text-center w-14">W (ft)</th>
                      <th class="py-2 px-2 text-center w-24">Billable Sft</th>
                      <th class="py-2 px-2 text-center w-20">Total RFT</th>
                      <th class="py-2 px-2 text-right w-16">Rate (₹)</th>
                      <th class="py-2 px-2.5 text-right w-24">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (r of falseCeilingScope()!.rooms; track r.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-2.5 text-stone-400 font-mono text-[10px]">{{ idx + 1 }}</td>
                        <td class="py-2 px-2.5">
                          <p class="font-semibold text-stone-900">{{ r.roomName }}</p>
                          @if (r.description) {
                            <p class="text-[10px] text-stone-500 italic">{{ r.description }}</p>
                          }
                        </td>
                        <td class="py-2 px-2 text-center text-stone-600 tabular-nums">{{ r.length }}</td>
                        <td class="py-2 px-2 text-center text-stone-600 tabular-nums">{{ r.width }}</td>
                        <td class="py-2 px-2 text-center font-bold text-stone-900 tabular-nums">
                          <span>{{ r.billableSft }}</span>
                          @if (r.grossArea > 0) {
                            <span class="block text-[9.5px] font-normal text-stone-400">Net: {{ r.grossArea }}</span>
                          }
                        </td>
                        <td class="py-2 px-2 text-center text-stone-700 font-medium tabular-nums">
                          <span>{{ calcPreviewRoomTotalRft(r) || '-' }}</span>
                          @if ((r.rft || 0) > 0) {
                            <span class="block text-[9.5px] text-stone-400">{{ r.rft }} iters</span>
                          }
                        </td>
                        <td class="py-2 px-2 text-right text-stone-600 tabular-nums">₹{{ r.rate }}</td>
                        <td class="py-2 px-2.5 text-right font-bold text-stone-900 tabular-nums">{{ formatCurrency(r.total) }}</td>
                      </tr>
                    }
                    <tr [class]="themeStyles().subTotalRowClass">
                      <td colspan="4" class="py-2 px-2.5 uppercase text-[10px]">
                        False Ceiling Rooms Subtotal
                        @if ((falseCeilingScope()!.discountPercent ?? 0) > 0) {
                          <span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">{{ falseCeilingScope()!.discountPercent }}% Discount Applied</span>
                        }
                      </td>
                      <td class="py-2 px-2 text-center font-mono">{{ falseCeilingScope()!.totalBillableSft }} sft</td>
                      <td class="py-2 px-2 text-center font-mono">{{ previewCeilingTotalRft() }} rft</td>
                      <td></td>
                      <td class="py-2 px-2.5 text-right tabular-nums">
                        @if ((falseCeilingScope()!.discountPercent ?? 0) > 0 && (falseCeilingScope()!.roomsTotalStandard ?? 0) > 0) {
                          <span class="opacity-60 line-through font-normal mr-1.5">{{ formatCurrency(falseCeilingScope()!.roomsTotalStandard!) }}</span>
                          <span class="font-extrabold">{{ formatCurrency(falseCeilingScope()!.roomsTotal) }}</span>
                        } @else {
                          <span>{{ formatCurrency(falseCeilingScope()!.roomsTotal) }}</span>
                        }
                      </td>
                    </tr>
                  </tbody>
                </table>
                </div>

              <!-- Derived Electrical & Technical Add-ons -->
              <div class="pdf-no-break">
                <div [class]="themeStyles().subTableTitleClass + ' flex items-center gap-2'">
                  <span [class]="'px-2 py-0.5 rounded text-[9px] font-extrabold ' + themeStyles().sectionBadgeBgClass + ' ' + themeStyles().sectionBadgeTextClass">
                    ADD-ONS
                  </span>
                  <span>Electrical &amp; Technical</span>
                </div>
                <div class="overflow-x-auto">
                <table class="w-full text-left text-[11px]">
                  <tbody class="divide-y divide-stone-100">
                    @for (line of ceilingAddonLinesVisible(); track line.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-3.5 text-stone-800 font-medium">{{ idx + 1 }}. {{ line.label }}</td>
                        <td class="py-2 px-3 text-stone-500 text-[10px]">{{ formatAddonSpec(line, (falseCeilingScope()!.totalBillableSft || 0) + previewCeilingTotalRft()) }}</td>
                        <td class="py-2 px-3.5 text-right font-semibold text-stone-900 tabular-nums">{{ formatCurrency(line.total) }}</td>
                      </tr>
                    }
                    @if (falseCeilingScope()!.gstPercent > 0) {
                      <tr class="bg-stone-50/70">
                        <td colspan="2" class="py-2 px-3.5 text-stone-700 font-semibold">GST ({{ falseCeilingScope()!.gstPercent }}%):</td>
                        <td class="py-2 px-3.5 text-right font-semibold text-stone-900 tabular-nums">{{ formatCurrency(falseCeilingScope()!.gstAmount) }}</td>
                      </tr>
                    }
                    <tr [class]="themeStyles().subtotalRowClass">
                      <td colspan="2" class="py-2.5 px-3.5 uppercase text-[10.5px]">FALSE CEILING GRAND TOTAL:</td>
                      <td class="py-2.5 px-3.5 text-right text-sm font-extrabold tabular-nums">
                        @if ((falseCeilingScope()!.discountPercent ?? 0) > 0 && (falseCeilingScope()!.grandTotalStandard ?? 0) > falseCeilingScope()!.grandTotal) {
                          <span class="opacity-65 line-through text-xs font-normal mr-2">{{ formatCurrency(falseCeilingScope()!.grandTotalStandard!) }}</span>
                          <span [class]="themeStyles().grandTotalTextClass">{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</span>
                        } @else {
                          <span [class]="themeStyles().grandTotalTextClass">{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</span>
                        }
                      </td>
                    </tr>
                  </tbody>
                </table>
                </div>
              </div>
              </div>
            </div>
          }

          <!-- ============================================================== -->
          <!-- 2. MANUAL WORKS SECTION                                        -->
          <!-- ============================================================== -->
          @if ((previewFilter() === 'ALL' || previewFilter() === 'MANUAL_WORKS') && hasManualWorksContent()) {
            <ng-container *ngTemplateOutlet="workScopePrintSection; context: {
              $implicit: manualWorksScope(),
              title: 'Scope 2: Manual Works Quotation',
              addonLines: manualWorksAddonLines(),
              includeClientNote: false,
              baseLabel: 'MANUAL WORKS BASE SUB-TOTAL:',
              addonsTotalLabel: 'MANUAL WORKS ADD-ONS SUBTOTAL:',
              preTaxTotalLabel: 'Manual Works Subtotal Before GST:',
              grandLabel: 'MANUAL WORKS GRAND TOTAL:'
            }" />
          }

          <!-- ============================================================== -->
          <!-- 3. MODULAR WOODWORK SECTION                                    -->
          <!-- ============================================================== -->
          @if (previewFilter() === 'ALL' || previewFilter() === 'MODULAR') {
            <ng-container *ngTemplateOutlet="workScopePrintSection; context: {
              $implicit: woodworkScope(),
              title: 'Scope 3: Modular Woodwork Quotation',
              addonLines: modularAddonLines(),
              includeClientNote: true,
              baseLabel: 'MODULAR WOODWORK BASE SUB-TOTAL:',
              addonsTotalLabel: 'MODULAR WOODWORK ADD-ONS SUBTOTAL:',
              preTaxTotalLabel: 'Modular Woodwork Subtotal Before GST:',
              grandLabel: 'MODULAR WOODWORK GRAND TOTAL:'
            }" />
          }

          <!-- ============================================================== -->
          <!-- 4, 5, 6. ACCESSORIES, APPLIANCES & OTHERS SECTIONS             -->
          <!-- ============================================================== -->
          @if ((previewFilter() === 'ALL' || previewFilter() === 'ACCESSORIES') && project()?.scopes?.accessories && hasSelectedAccessories()) {
            <ng-container *ngTemplateOutlet="catalogScopePrintSection; context: {
              $implicit: selectedAccessories(),
              title: 'Scope 4: Modular Kitchen Accessories',
              totalLabel: 'ACCESSORIES GRAND TOTAL:',
              scopeTotal: accessoryScope()!.total,
              scopeStandardTotal: accessoryScope()!.subtotalStandard ?? accessoryScope()!.total,
              discountPercent: accessoryScope()!.discountPercent ?? 0
            }" />
          }

          @if ((previewFilter() === 'ALL' || previewFilter() === 'APPLIANCES') && project()?.scopes?.appliances && hasSelectedAppliances()) {
            <ng-container *ngTemplateOutlet="catalogScopePrintSection; context: {
              $implicit: selectedAppliances(),
              title: 'Scope 5: Kitchen & Home Appliances',
              totalLabel: 'APPLIANCES GRAND TOTAL:',
              scopeTotal: appliancesScope()!.total,
              scopeStandardTotal: appliancesScope()!.subtotalStandard ?? appliancesScope()!.total,
              discountPercent: appliancesScope()!.discountPercent ?? 0
            }" />
          }

          @if ((previewFilter() === 'ALL' || previewFilter() === 'OTHERS') && project()?.scopes?.others && hasSelectedOthers()) {
            <ng-container *ngTemplateOutlet="catalogScopePrintSection; context: {
              $implicit: selectedOthers(),
              title: 'Scope 6: Other Works & Bought-out Items',
              totalLabel: 'OTHERS GRAND TOTAL:',
              scopeTotal: othersScope()!.total,
              scopeStandardTotal: othersScope()!.subtotalStandard ?? othersScope()!.total,
              discountPercent: othersScope()!.discountPercent ?? 0
            }" />
          }

          <ng-container *ngTemplateOutlet="scopeInvestmentSummary" />

          <!-- ============================================================== -->
          <!-- 7. FINISHES, MATERIALS & BRANDS SHOWCASE                       -->
          <!-- ============================================================== -->
          @if (previewFilter() === 'ALL' && (finishSwatches().length > 0 || hardwareBrandSummary().length > 0)) {
            <div class="mb-7 pdf-no-break">
              <div [class]="themeStyles().sectionHdrClass">
                <div class="flex items-center gap-2">
                  <span [class]="themeStyles().sectionDotClass"></span>
                  <h3 [class]="themeStyles().sectionTitleClass">
                    {{ selectedTheme() === 'LUXURY' ? 'Curated Finishes, Materials & Brands' : 'Materials, Finishes & Hardware Brands' }}
                  </h3>
                </div>
                <span class="text-[10px] opacity-80">{{ project()?.tier || 'Standard' }} Specification</span>
              </div>

              @if (finishSwatches().length > 0) {
                <div class="grid grid-cols-3 gap-2.5 mb-3">
                  @for (sw of finishSwatches(); track sw.finish) {
                    <div [class]="themeStyles().materialCardClass + ' flex items-start gap-2.5'">
                      <span class="w-8 h-8 rounded border border-stone-300 shrink-0 shadow-xs" [style.background]="sw.color"></span>
                      <div class="min-w-0">
                        <p class="font-bold text-[11px] truncate">{{ sw.finish }}</p>
                        <p class="text-[9.5px] opacity-70 leading-tight mt-0.5">{{ sw.desc }}</p>
                      </div>
                    </div>
                  }
                </div>
              }

              <div [class]="themeStyles().infoCardClass">
                <p [class]="'font-bold text-[10px] uppercase tracking-wider mb-1.5 ' + themeStyles().infoCardTitleClass">
                  Selected Core &amp; Hardware Partners
                </p>
                <div class="flex flex-wrap gap-2">
                  @for (partner of hardwareBrandSummary(); track partner) {
                    <span class="px-2.5 py-1 rounded-md border border-stone-300 bg-stone-50 text-[10.5px] font-semibold text-stone-800">
                      {{ partner }}
                    </span>
                  }
                </div>
              </div>
            </div>
          }

          <!-- ============================================================== -->
          <!-- 8. COMMERCIAL PROPOSAL SUMMARY & PAYMENT MILESTONE SCHEDULE    -->
          <!-- ============================================================== -->
          <div class="mb-6 pdf-no-break">
            <div [class]="themeStyles().sectionHdrClass">
              <div class="flex items-center gap-2">
                <span [class]="themeStyles().sectionDotClass"></span>
                <h3 [class]="themeStyles().sectionTitleClass">Consolidated Investment Proposal</h3>
              </div>
              <span class="text-[10px] opacity-80">Inclusive of applicable GST</span>
            </div>

            <div [class]="themeStyles().tableBoxClass + ' rounded-t-none'">
              <table class="w-full text-left text-[11px]">
                <thead [class]="themeStyles().tableHeadClass">
                  <tr>
                    <th class="py-2 px-3.5">Scope</th>
                    <th class="py-2 px-3 text-right">Standard Value (₹)</th>
                    <th class="py-2 px-3.5 text-right font-bold">Net / Final (₹)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                  @if (project()?.scopes?.falseCeiling && (falseCeilingScope()?.grandTotal || 0) > 0) {
                    <tr>
                      <td class="py-2 px-3.5 font-medium">1. False Ceiling Work ({{ falseCeilingScope()?.totalBillableSft || 0 }} sft + {{ previewCeilingTotalRft() }} rft)</td>
                      <td class="py-2 px-3 text-right text-stone-500 tabular-nums">{{ formatCurrency(falseCeilingScope()?.grandTotalStandard ?? falseCeilingScope()?.grandTotal ?? 0) }}</td>
                      <td class="py-2 px-3.5 text-right font-bold tabular-nums">{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</td>
                    </tr>
                  }
                  @if (hasManualWorksContent()) {
                    <tr>
                      <td class="py-2 px-3.5 font-medium">2. Manual Works (Incl. GST)</td>
                      <td class="py-2 px-3 text-right text-stone-500 tabular-nums">{{ formatCurrency(manualWorksScope()?.grandTotalStandard || 0) }}</td>
                      <td class="py-2 px-3.5 text-right font-bold tabular-nums">{{ formatCurrency(manualWorksScope()?.grandTotalDiscounted || 0) }}</td>
                    </tr>
                  }
                  @if (woodworkScope()) {
                    <tr>
                      <td class="py-2 px-3.5 font-medium">3. Modular Woodwork (Incl. {{ woodworkScope()?.gstPercent ?? 18 }}% GST)</td>
                      <td class="py-2 px-3 text-right text-stone-500 tabular-nums">{{ formatCurrency(woodworkScope()?.grandTotalStandard || 0) }}</td>
                      <td class="py-2 px-3.5 text-right font-bold tabular-nums">{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</td>
                    </tr>
                  }
                  @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                    <tr>
                      <td class="py-2 px-3.5 font-medium">4. Modular Kitchen Accessories</td>
                      <td class="py-2 px-3 text-right text-stone-500 tabular-nums">{{ formatCurrency(accessoryScope()?.subtotalStandard ?? accessoryScope()?.total ?? 0) }}</td>
                      <td class="py-2 px-3.5 text-right font-bold tabular-nums">{{ formatCurrency(accessoryScope()?.total || 0) }}</td>
                    </tr>
                  }
                  @if (project()?.scopes?.appliances && (appliancesScope()?.total || 0) > 0) {
                    <tr>
                      <td class="py-2 px-3.5 font-medium">5. Kitchen &amp; Home Appliances</td>
                      <td class="py-2 px-3 text-right text-stone-500 tabular-nums">{{ formatCurrency(appliancesScope()?.subtotalStandard ?? appliancesScope()?.total ?? 0) }}</td>
                      <td class="py-2 px-3.5 text-right font-bold tabular-nums">{{ formatCurrency(appliancesScope()?.total || 0) }}</td>
                    </tr>
                  }
                  @if (project()?.scopes?.others && (othersScope()?.total || 0) > 0) {
                    <tr>
                      <td class="py-2 px-3.5 font-medium">6. Other Works &amp; Bought-out Items</td>
                      <td class="py-2 px-3 text-right text-stone-500 tabular-nums">{{ formatCurrency(othersScope()?.subtotalStandard ?? othersScope()?.total ?? 0) }}</td>
                      <td class="py-2 px-3.5 text-right font-bold tabular-nums">{{ formatCurrency(othersScope()?.total || 0) }}</td>
                    </tr>
                  }
                  <tr [class]="themeStyles().subtotalRowClass">
                    <td class="py-2.5 px-3.5 font-extrabold uppercase text-xs">CONSOLIDATED CONTRACT TOTAL</td>
                    <td class="py-2.5 px-3 text-right text-xs opacity-70 line-through tabular-nums">{{ formatCurrency(combinedTotals().combinedStandardTotal) }}</td>
                    <td [class]="'py-2.5 px-3.5 text-right text-sm font-extrabold tabular-nums ' + themeStyles().grandTotalTextClass">
                      {{ formatCurrency(combinedTotals().combinedGrandTotal) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div [class]="themeStyles().sectionHdrClass + ' mt-3'">
              <div class="flex items-center gap-2">
                <span [class]="themeStyles().sectionDotClass"></span>
                <h3 [class]="themeStyles().sectionTitleClass">Commercial Payment Milestone Schedule</h3>
              </div>
            </div>

            <div [class]="themeStyles().tableBoxClass + ' rounded-t-none !mb-0'">
              <table class="w-full text-left text-[11px]">
                <tbody class="divide-y divide-stone-100">
                  @for (m of project()?.paymentSchedule ?? []; track m.id) {
                    <tr>
                      <td class="py-2 px-3.5 font-semibold text-stone-800">{{ m.label }}</td>
                      <td class="py-2 px-3 text-stone-500 text-[10px]">{{ m.notes }}</td>
                      <td class="py-2 px-3.5 text-right font-extrabold text-stone-900 tabular-nums">{{ formatCurrency(m.amount) }}</td>
                    </tr>
                  }
                  <tr [class]="themeStyles().subTotalRowClass">
                    <td colspan="2" class="py-2 px-3.5 uppercase text-[10.5px]">TOTAL MILESTONE AMOUNT:</td>
                    <td class="py-2 px-3.5 text-right text-sm font-extrabold tabular-nums">{{ formatCurrency(paymentMilestoneTotal()) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- ============================================================== -->
          <!-- 9. BANK DETAILS, MATERIAL SPEC STANDARDS, T&C & SIGN-OFF       -->
          <!-- ============================================================== -->
          <div class="grid grid-cols-1 gap-4 mb-6 text-xs pdf-no-break">
            <div [class]="themeStyles().infoCardClass">
              <p [class]="'font-bold text-[10.5px] uppercase tracking-wider mb-2 ' + themeStyles().infoCardTitleClass">
                NEFT / RTGS BANK TRANSFER DETAILS
              </p>
              <p><strong>Bank Name:</strong> {{ settings().bankName || 'HDFC Bank' }}</p>
              <p class="mt-0.5"><strong>Account Name:</strong> {{ settings().companyName }}</p>
              <p class="mt-0.5"><strong>Account Number:</strong> {{ settings().accountNumber || '50200012345678' }}</p>
              <p class="mt-0.5"><strong>IFSC Code:</strong> {{ settings().ifscCode || 'HDFC0001234' }}</p>
              <p class="mt-0.5"><strong>Branch:</strong> {{ settings().branch || 'Jubilee Hills, Hyderabad' }}</p>
              <p class="mt-0.5"><strong>GSTIN:</strong> {{ settings().companyGST }}</p>
            </div>

            <div [class]="themeStyles().infoCardClass">
              <p [class]="'font-bold text-[10.5px] uppercase tracking-wider mb-2 ' + themeStyles().infoCardTitleClass">
                MATERIAL SPECIFICATION STANDARDS
              </p>
              <ul class="space-y-1 opacity-85 list-disc list-inside text-[10.5px]">
                <li><strong>Carcass:</strong> 100% BWP Marine Plywood for wet zones; HDHMR / BWP for dry zones.</li>
                <li><strong>Hardware:</strong> Soft-close hinges ({{ hardwarePartnerLabel() }}) &amp; Quadro drawer runners.</li>
                <li><strong>Shutters:</strong> 1mm high-pressure gloss/matte laminates, polymer, acrylic, or tinted profile glass.</li>
                <li><strong>Ceiling:</strong> Saint-Gobain Gypsum with GI perimeter channel framing.</li>
                <li><strong>Warranty:</strong> 10 years comprehensive warranty on modular woodwork against manufacturing defects.</li>
              </ul>
            </div>
          </div>

          <div [class]="themeStyles().termsCardClass + ' pdf-no-break'">
            <p [class]="'font-bold uppercase tracking-wider text-[10.5px] mb-2 ' + themeStyles().infoCardTitleClass">
              TERMS &amp; CONDITIONS
            </p>
            <ol class="space-y-1 list-decimal list-inside leading-relaxed">
              @for (t of settings().termsAndConditions; track t) {
                <li>{{ t }}</li>
              }
            </ol>
          </div>

          <div [class]="themeStyles().sigGridClass + ' pdf-no-break'">
            <div [class]="themeStyles().sigCardClass">
              <div class="h-14 border-b border-dashed border-stone-400 mb-2"></div>
              <p class="font-bold">Customer Acceptance &amp; Sign-off</p>
              <p class="opacity-70 text-[10px]">Name: {{ project()?.client?.name || 'Authorized Signatory' }}</p>
              <p class="opacity-60 text-[10px]">Date:</p>
            </div>
            <div [class]="themeStyles().sigCardClass + ' text-right'">
              <div class="h-14 border-b border-dashed border-stone-400 mb-2"></div>
              <p class="font-bold">For {{ settings().companyName }}</p>
              <p class="opacity-70 text-[10px]">Authorized Design Studio Signatory</p>
              <p class="opacity-60 text-[10px]">Company Stamp &amp; Signature</p>
            </div>
          </div>

        </div>
      </div>
    </div>

    <!-- EXCEL BoQ PREVIEW MODAL -->
    @if (showBoqPreview()) {
      <div class="fixed inset-0 z-[100] bg-black/50 p-3 sm:p-6 flex items-center justify-center" (click)="closeBoqPreview()">
        <section role="dialog"
                 aria-modal="true"
                 aria-labelledby="boq-preview-title"
                 class="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[94vh] flex flex-col overflow-hidden"
                 (click)="$event.stopPropagation()">
          <header class="no-print flex items-center justify-between gap-4 p-4 sm:px-6 border-b border-stone-200">
            <div>
              <h2 id="boq-preview-title" class="text-lg font-bold text-stone-900">Excel BoQ Preview</h2>
              <p class="text-xs text-stone-500 mt-1">Review every workbook sheet, then download Excel or a print-ready PDF.</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button"
                      (click)="downloadBoqPdf()"
                      [disabled]="isGeneratingBoqPdf() || isLoadingBoqPreview() || !boqPreviewSheets().length"
                      class="px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F2744] text-white hover:opacity-90 disabled:opacity-50">
                {{ isGeneratingBoqPdf() ? 'Creating PDF...' : 'Download BoQ PDF' }}
              </button>
              <button type="button"
                      (click)="downloadExcel()"
                      [disabled]="isLoadingBoqPreview() || !boqPreviewSheets().length"
                      class="px-3 py-2 rounded-lg text-xs font-semibold border border-stone-300 text-stone-700 hover:bg-stone-50 disabled:opacity-50">
                Download Excel
              </button>
              <button type="button"
                      (click)="closeBoqPreview()"
                      class="p-2 rounded-lg text-stone-500 hover:bg-stone-100"
                      aria-label="Close BoQ preview">
                <app-icon name="X" [size]="18" />
              </button>
            </div>
          </header>

          @if (isLoadingBoqPreview()) {
            <div class="p-10 text-center text-sm text-stone-500">Preparing BoQ sheets...</div>
          } @else if (boqPreviewError()) {
            <div class="p-8 text-center text-sm text-red-700">{{ boqPreviewError() }}</div>
          } @else {
            <div class="overflow-auto p-3 sm:p-6">
              <div id="boq-printable" class="max-w-6xl mx-auto bg-white p-5 sm:p-8 text-slate-900 font-sans">
                <div class="border-b-2 border-slate-700 pb-4 mb-6">
                  <p class="text-lg font-bold">{{ settings().companyName }}</p>
                  <p class="text-[10px] text-slate-500">{{ settings().companyAddress }}</p>
                  <div class="mt-3 flex flex-wrap justify-between gap-2 text-[10px] text-slate-600">
                    <span>Client: {{ project()?.client?.name || 'Valued Client' }}</span>
                    <span>Project: {{ project()?.name || 'Interior Design Project' }}</span>
                    <span>Quotation: {{ project()?.quotationNumber || 'Draft' }}</span>
                    <span>Date: {{ quotationDate() }}</span>
                  </div>
                </div>

                @for (sheet of boqPreviewSheets(); track sheet.name) {
                  <section class="boq-preview-sheet mb-8">
                    <h3 class="bg-slate-800 text-white px-3 py-2 text-sm font-bold uppercase tracking-wide">{{ sheet.name }}</h3>
                    <div class="overflow-x-auto border border-slate-200">
                      <table class="boq-preview-table border-collapse text-[9px] leading-snug"
                             [style.min-width.px]="boqTableMinWidth(sheet)">
                        <tbody>
                          @for (row of sheet.rows; track rowIndex; let rowIndex = $index) {
                            <tr [class]="boqRowClass(row, rowIndex)">
                              @for (cell of row; track cellIndex; let cellIndex = $index) {
                                <td class="border-b border-r border-slate-200 px-1.5 py-1 align-top whitespace-pre-wrap"
                                  [class.font-semibold]="boqIsColumnHeaderRow(row)"
                                  [class.text-right]="boqCellIsNumber(cell)"
                                  [style.width.px]="boqColumnWidth(sheet, cellIndex)">
                                  {{ formatBoqCell(cell) }}
                                </td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  </section>
                }
              </div>
            </div>
          }
        </section>
      </div>
    }
  `,
})
export class PreviewPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private projectService = inject(ProjectService);
  private settingsService = inject(SettingsService);
  private pricingService = inject(PricingService);
  private exportService = inject(ExportService);

  private readonly products = productsData as Product[];
  private readonly qualityTiers = qualityTiersData as QualityTier[];
  private readonly addons = addonsData as Addon[];

  projectId = signal<string>('');
  isGeneratingPdf = signal<boolean>(false);
  showBoqPreview = signal<boolean>(false);
  isLoadingBoqPreview = signal<boolean>(false);
  isGeneratingBoqPdf = signal<boolean>(false);
  boqPreviewError = signal<string>('');
  boqPreviewSheets = signal<Array<{ name: string; rows: unknown[][]; columnWidths: number[] }>>([]);
  previewFilter = signal<'ALL' | 'CEILING' | 'MANUAL_WORKS' | 'MODULAR' | 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS'>('ALL');

  statuses: Array<'Draft' | 'Sent' | 'Approved'> = ['Draft', 'Sent', 'Approved'];
  readonly pdfThemes: ThemePaletteTokens[] = [
    THEME_CONFIGS.ECONOMY,
    THEME_CONFIGS.STANDARD,
    THEME_CONFIGS.PREMIUM,
    THEME_CONFIGS.LUXURY,
  ];

  project = computed(() => this.projectService.getProject(this.projectId()));
  settings = computed(() => this.settingsService.settings());
  clientQuotationTitle = computed(() => {
    const clientName = this.project()?.client?.name?.trim();
    return clientName ? `${clientName} Quotation` : 'Interior Design Quotation';
  });
  quotationFileName = computed(() => {
    const clientName = this.project()?.client?.name?.trim()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    return `${clientName || 'client'}quotation`;
  });

  projectQualityTheme = computed<CanonicalPdfTheme>(() =>
    this.tierToCanonicalTheme(this.project()?.tier)
  );

  selectedTheme = computed<CanonicalPdfTheme>(() => {
    const saved = this.project()?.pdfTheme;
    if (saved === 'ECONOMY' || saved === 'STANDARD' || saved === 'PREMIUM' || saved === 'LUXURY') {
      return saved;
    }
    return this.projectQualityTheme();
  });

  isThemeMatchingProjectQuality = computed(() =>
    this.selectedTheme() === this.projectQualityTheme()
  );

  themeStyles = computed<ThemePaletteTokens>(() => THEME_CONFIGS[this.selectedTheme()]);

  woodworkScope = computed(() => this.project()?.woodworkScope);
  manualWorksScope = computed(() => this.project()?.manualWorksScope);
  falseCeilingScope = computed(() => this.project()?.falseCeilingScope);
  accessoryScope = computed(() => this.project()?.accessoryScope);
  appliancesScope = computed(() => this.project()?.appliancesScope);
  othersScope = computed(() => this.project()?.othersScope);

  hasManualWorksContent = computed(() => {
    const mw = this.manualWorksScope();
    if (!mw) return false;
    return (mw.grandTotalDiscounted || 0) > 0 || mw.rooms.some(r => r.groups.length > 0);
  });

  selectedAccessories = computed(() => (this.accessoryScope()?.items || []).filter(i => (i.quantity || 0) > 0));
  hasSelectedAccessories = computed(() => this.selectedAccessories().length > 0);
  selectedAppliances = computed(() => (this.appliancesScope()?.items || []).filter(i => (i.quantity || 0) > 0));
  hasSelectedAppliances = computed(() => this.selectedAppliances().length > 0);
  selectedOthers = computed(() => (this.othersScope()?.items || []).filter(i => (i.quantity || 0) > 0));
  hasSelectedOthers = computed(() => this.selectedOthers().length > 0);

  modularAddonLines = computed<AddonLineItem[]>(() => {
    const ww = this.woodworkScope();
    if (!ww) return [];
    return ww.extras.addonLines
      ? this.pricingService.migrateWoodworkAddonLines(ww.extras.addonLines).lines
      : this.pricingService.buildDefaultWoodworkAddonLines(ww.extras, 0, false);
  });

  manualWorksAddonLines = computed<AddonLineItem[]>(() => {
    const mw = this.manualWorksScope();
    if (!mw) return [];
    return mw.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(mw.extras, 0, false);
  });

  ceilingAddonLines = computed<AddonLineItem[]>(() => {
    const fc = this.falseCeilingScope();
    if (!fc) return [];
    return this.pricingService.getVisibleCeilingAddonLines(fc);
  });

  ceilingAddonLinesVisible = computed<AddonLineItem[]>(() =>
    this.ceilingAddonLines().filter(l => l.total > 0)
  );

  finishSwatches = computed(() => {
    const scopes = [this.woodworkScope(), this.manualWorksScope()].filter((s): s is WoodworkScope => !!s);
    const seen = new Map<string, { finish: string; color: string; desc: string }>();
    for (const scope of scopes) {
      for (const room of scope.rooms) {
        for (const group of room.groups) {
          for (const item of group.items) {
            if ((item.standardPrice || 0) <= 0 && (item.discountedPrice || 0) <= 0) continue;
            const rawFinish = (item.finish || '').trim();
            if (!rawFinish || /hardware/i.test(rawFinish)) continue;
            const key = rawFinish.toLowerCase();
            if (seen.has(key)) continue;
            const match = FINISH_SWATCH_MAP.find(m => m.pattern.test(rawFinish));
            seen.set(key, {
              finish: rawFinish,
              color: match?.color ?? '#D6CFC7',
              desc: match?.desc ?? 'Custom specified surface finish',
            });
          }
        }
      }
    }
    return Array.from(seen.values()).slice(0, 6);
  });

  hardwareBrandSummary = computed<string[]>(() => {
    const partners = new Set<string>(['BWP Marine / HDHMR Core']);
    const scopes = [this.woodworkScope(), this.manualWorksScope()].filter((s): s is WoodworkScope => !!s);
    let hasHettich = false;
    let hasSalice = false;
    for (const scope of scopes) {
      for (const room of scope.rooms) {
        for (const group of room.groups) {
          for (const item of group.items) {
            if (!item.hinges) continue;
            if (this.isSaliceHingeItem(item)) hasSalice = true;
            else hasHettich = true;
          }
        }
      }
    }
    if (hasSalice) partners.add('Salice Italian Concealed Hinges');
    if (hasHettich) partners.add('Hettich Soft-Close Hardware');
    if (this.project()?.scopes?.falseCeiling) partners.add('Saint-Gobain Gypsum & GI Framing');
    const catalogGroups: Array<AccessoryItem[]> = [
      this.project()?.scopes?.accessories ? this.selectedAccessories() : [],
      this.project()?.scopes?.appliances ? this.selectedAppliances() : [],
      this.project()?.scopes?.others ? this.selectedOthers() : [],
    ];
    for (const list of catalogGroups) {
      for (const item of list) {
        if (item.brand) {
          partners.add(item.model ? `${item.brand} (${item.model})` : item.brand);
        }
      }
    }
    return Array.from(partners);
  });

  hardwarePartnerLabel = computed(() => {
    const isLux = this.project()?.tier?.toLowerCase() === 'luxury' || this.selectedTheme() === 'LUXURY';
    return isLux ? 'Salice / Hettich Soft-Close' : 'Hettich / Salice Soft-Close';
  });

  combinedTotals = computed(() => {
    const p = this.project();
    if (!p) {
      return {
        falseCeilingTotal: 0,
        manualWorksStandardTotal: 0,
        manualWorksDiscountedTotal: 0,
        woodworkStandardTotal: 0,
        woodworkDiscountedTotal: 0,
        accessoriesTotal: 0,
        appliancesTotal: 0,
        othersTotal: 0,
        combinedGrandTotal: 0,
        combinedStandardTotal: 0,
        savingsAmount: 0,
      };
    }
    return this.pricingService.calcCombinedProjectTotals(p);
  });

  quotationDate = computed((): string => {
    const p = this.project();
    if (!p?.createdAt) return new Date().toLocaleDateString('en-IN');
    return new Date(p.createdAt).toLocaleDateString('en-IN');
  });

  paymentMilestoneTotal = computed((): number => {
    const sched = this.project()?.paymentSchedule || [];
    return sched.reduce((sum, m) => sum + (m.amount || 0), 0);
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('projectId') || params.get('id');
      if (id) {
        this.projectId.set(id);
      }
    });
  }

  private tierToCanonicalTheme(tier: string | undefined): CanonicalPdfTheme {
    const key = (tier || '').trim().toLowerCase();
    if (key === 'economy') return 'ECONOMY';
    if (key === 'premium') return 'PREMIUM';
    if (key === 'luxury') return 'LUXURY';
    return 'STANDARD';
  }

  formatCurrency(val: number): string {
    return this.pricingService.formatCurrency(val);
  }

  workItemDescription(item: WoodworkLineItem): string {
    return getWoodworkItemDescription(item);
  }

  isSaliceHingeItem(item: WoodworkLineItem): boolean {
    return getEffectiveHingeBrand(item) === 'Salice';
  }

  hasVisibleWorkRoom(room: { groups: Array<{ items: WoodworkLineItem[]; subtotalStandard: number; subtotalDiscounted: number }> }): boolean {
    return room.groups.some(g => g.items.length > 0 && (g.subtotalStandard > 0 || g.subtotalDiscounted > 0));
  }

  getVisibleAddons(lines: AddonLineItem[]): AddonLineItem[] {
    return lines.filter(l => l.total > 0);
  }

  formatAddonSpec(line: AddonLineItem, billableSft = 0): string {
    return this.pricingService.formatAddonLineSpec(line, billableSft);
  }

  calcPreviewRoomTotalRft(room: Partial<FalseCeilingRoom>): number {
    return this.pricingService.calcCeilingRoomTotalRft(room);
  }

  previewCeilingTotalRft(): number {
    const fc = this.falseCeilingScope();
    if (!fc) return 0;
    if (fc.totalBillableRft !== undefined) return fc.totalBillableRft;
    return Math.round((fc.rooms || []).reduce((sum, r) => sum + this.calcPreviewRoomTotalRft(r), 0) * 100) / 100;
  }

  setStatus(status: 'Draft' | 'Sent' | 'Approved'): void {
    this.projectService.updateProject(this.projectId(), { status });
  }

  setPdfTheme(pdfTheme: QuotationPdfTheme): void {
    this.projectService.updateProject(this.projectId(), { pdfTheme });
  }

  matchProjectQualityTheme(): void {
    this.setPdfTheme(this.projectQualityTheme());
  }

  setQuotationGst(gstPercent: number): void {
    const p = this.project();
    const ww = this.woodworkScope();
    if (!p || !ww) return;
    const updatedWW = this.pricingService.calcWoodworkScope({ ...ww, gstPercent }, 0, { includeAccessories: false });
    const mw = this.manualWorksScope();
    const updatedMW = mw
      ? this.pricingService.calcWoodworkScope({ ...mw, gstPercent }, 0, { includeAccessories: false })
      : undefined;
    this.projectService.updateProject(p.id, {
      woodworkScope: updatedWW,
      ...(updatedMW ? { manualWorksScope: updatedMW } : {}),
    });
  }

  async downloadPdf(): Promise<void> {
    this.isGeneratingPdf.set(true);
    try {
      const p = this.project();
      const s = this.settings();
      const themeName = this.themeStyles().label;
      const footerLeft = `${s.companyName}  ·  ${p?.quotationNumber || 'Draft'}  ·  ${themeName} Format`;
      await this.exportService.downloadQuotationPDF(
        'quotation-printable',
        this.quotationFileName(),
        'portrait',
        footerLeft
      );
    } finally {
      this.isGeneratingPdf.set(false);
    }
  }

  async downloadExcel(): Promise<void> {
    const p = this.project();
    if (!p) return;
    await this.exportService.downloadProjectXLSX({
      project: p,
      settings: this.settings(),
      products: this.products,
      qualityTiers: this.qualityTiers,
      addons: this.addons,
    });
  }

  async openBoqPreview(): Promise<void> {
    const p = this.project();
    if (!p) return;
    this.showBoqPreview.set(true);
    this.isLoadingBoqPreview.set(true);
    this.boqPreviewError.set('');
    try {
      const sheets = await this.exportService.getProjectXLSXPreview({
        project: p,
        settings: this.settings(),
        products: this.products,
        qualityTiers: this.qualityTiers,
        addons: this.addons,
      });
      if (!sheets.length) {
        this.boqPreviewError.set('No BoQ sheets are available for this project.');
        return;
      }
      this.boqPreviewSheets.set(sheets);
    } catch (error) {
      console.error('[preview] Unable to prepare Excel BoQ preview', error);
      this.boqPreviewError.set('Unable to prepare the BoQ preview. Please try again.');
    } finally {
      this.isLoadingBoqPreview.set(false);
    }
  }

  closeBoqPreview(): void {
    this.showBoqPreview.set(false);
  }

  async downloadBoqPdf(): Promise<void> {
    const p = this.project();
    if (!p) return;
    this.isGeneratingBoqPdf.set(true);
    this.boqPreviewError.set('');
    try {
      const safeNum = p.quotationNumber ? p.quotationNumber.replace(/[^a-zA-Z0-9-]/g, '') : 'Quote';
      await this.exportService.downloadQuotationPDF(
        'boq-printable',
        `LA-ITALIYA-BoQ-${safeNum}`,
        'landscape',
        `${this.settings().companyName} · Excel BoQ`
      );
    } catch (error) {
      console.error('[preview] Unable to generate BoQ PDF', error);
      this.boqPreviewError.set('Unable to generate the BoQ PDF. Please try again.');
    } finally {
      this.isGeneratingBoqPdf.set(false);
    }
  }

  boqIsColumnHeaderRow(row: unknown[]): boolean {
    return row.some(cell =>
      typeof cell === 'string' &&
      ['S.No', 'SCOPE SUMMARY', 'PAYMENT SCHEDULE', 'BANK TRANSFER DETAILS', 'TERMS & CONDITIONS', 'EXTRAS & CHARGES'].includes(cell)
    );
  }

  boqRowClass(row: unknown[], rowIndex: number): string {
    if (this.boqIsColumnHeaderRow(row)) return 'bg-slate-200 text-slate-900';
    return rowIndex % 2 === 0 ? 'bg-white' : 'bg-slate-50';
  }

  boqCellIsNumber(value: unknown): boolean {
    return typeof value === 'number';
  }

  formatBoqCell(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toLocaleDateString('en-IN');
    return String(value);
  }

  boqColumnWidth(sheet: { rows: unknown[][]; columnWidths: number[] }, columnIndex: number): number {
    return Math.max(sheet.columnWidths[columnIndex] ?? 12, 8) * 8;
  }

  boqTableMinWidth(sheet: { rows: unknown[][]; columnWidths: number[] }): number {
    const columnCount = sheet.rows.reduce((max, row) => Math.max(max, row.length), 0);
    return Array.from({ length: columnCount }, (_, index) => this.boqColumnWidth(sheet, index))
      .reduce((total, width) => total + width, 0);
  }

  printDoc(): void {
    window.print();
  }

  shareWhatsApp(): void {
    const p = this.project();
    const s = this.settings();
    const grand = this.combinedTotals().combinedGrandTotal;
    const save = this.combinedTotals().savingsAmount;
    const phone = p?.client?.phone ? p.client.phone.replace(/[^0-9]/g, '') : '';
    const scopeLines: string[] = [];
    if (p?.scopes?.falseCeiling) scopeLines.push('- False Ceiling & Lighting');
    if (this.hasManualWorksContent()) scopeLines.push('- Manual Works');
    scopeLines.push('- Modular Woodwork (with 100% BWP Marine ply & Hettich/Salice hinges)');
    if (p?.scopes?.accessories && this.hasSelectedAccessories()) scopeLines.push('- Kitchen Accessories');
    if (p?.scopes?.appliances && this.hasSelectedAppliances()) scopeLines.push('- Appliances');
    if (p?.scopes?.others && this.hasSelectedOthers()) scopeLines.push('- Others');
    const text = `Dear ${p?.client?.name || 'Customer'},\n\nGreetings from *${s.companyName}* (Hyderabad)!\n\nPlease find your interior design quotation:\n*Project:* ${p?.name}\n*Ref:* ${p?.quotationNumber}\n*Format:* ${this.themeStyles().label}\n*Total Investment:* ${this.formatCurrency(grand)}\n*Total Savings:* ${this.formatCurrency(save)}\n\nScopes Covered:\n${scopeLines.join('\n')}\n\nContact us at ${s.companyPhone} or visit ${s.companyWebsite}.\n\nWarm regards,\n*${s.companyName}*`;
    const target = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(target, '_blank');
  }

  shareEmail(): void {
    const p = this.project();
    const s = this.settings();
    const grand = this.combinedTotals().combinedGrandTotal;
    const email = p?.client?.email || '';
    const subject = `Interior Quotation - ${p?.name} (${p?.quotationNumber}) - ${s.companyName}`;
    const body = `Dear ${p?.client?.name || 'Valued Client'},\n\nPlease find the interior design quotation details for "${p?.name}".\n\nQuotation Ref: ${p?.quotationNumber}\nFormat: ${this.themeStyles().label}\nTotal Investment: ${this.formatCurrency(grand)}\nValidity: 30 days\n\nBank Details:\nBank: ${s.bankName}\nA/C No: ${s.accountNumber}\nIFSC: ${s.ifscCode}\n\nRegards,\n${s.companyName}\n${s.companyAddress}\n${s.companyPhone} | ${s.companyWebsite}`;
    window.open(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  }
}
