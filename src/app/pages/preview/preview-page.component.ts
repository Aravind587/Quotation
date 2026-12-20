import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { SettingsService } from '../../services/settings.service';
import { PricingService } from '../../services/pricing.service';
import { ExportService } from '../../services/export.service';
import { Project, Product, QualityTier, Addon, AddonLineItem, QuotationPdfTheme, WoodworkLineItem } from '../../models';
import { getWoodworkItemDescription } from '../../data/rateCard';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';
import addonsData from '../../data/addons.json';

@Component({
  selector: 'app-preview-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  styles: [`
    @media print {
      @page { size: A4 landscape; margin: 10mm; }
      @page scope-cover { size: A4 landscape; margin: 0; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
      body { margin: 0 !important; background: white !important; font-size: 11px !important; }
      .no-print { display: none !important; }
      .px-4.py-6.min-h-screen { padding: 0 !important; min-height: 0 !important; }
      #quotation-printable { box-shadow: none !important; border: none !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; border-radius: 0 !important; }
      .pdf-document-header { display: none !important; }
      .pdf-section-divider { display: none !important; }
      #quotation-printable .overflow-x-auto { overflow: visible !important; }
      .pdf-scope-start { page: scope-cover; page-break-before: always !important; page-break-after: always !important; break-before: page !important; break-after: page !important; width: 100% !important; height: 210mm !important; display: block !important; position: relative !important; overflow: hidden !important; }
      .pdf-cover-overlay { position: absolute !important; inset: 0 !important; z-index: 2 !important; width: 100% !important; height: 100% !important; padding: 32px !important; background: rgba(0,0,0,0.45) !important; }
      .pdf-cover-image { position: absolute !important; inset: 0 !important; z-index: 1 !important; width: 100% !important; height: 100% !important; padding: 0 !important; }
      .pdf-cover-image-element { display: block !important; width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; object-fit: cover !important; }
      .pdf-cover-title { font-size: 48px !important; letter-spacing: 4px !important; text-shadow: 0 2px 12px rgba(0,0,0,0.6); }
      table { page-break-inside: auto; width: 100%; }
      tr { page-break-inside: avoid; page-break-after: auto; }
      thead { display: table-header-group; }
      .mb-10 { page-break-inside: auto !important; break-inside: auto !important; }
    }
    .scope-hdr { position: relative; }
    .no-print-break { page-break-inside: avoid !important; }
  `],
  template: `
    <div class="px-4 py-6 min-h-screen" style="background:#f5f0e8">

      <!-- TOP ACTION BAR (No-print) -->
      <div class="no-print max-w-5xl mx-auto mb-6 bg-white p-3.5 rounded-2xl shadow-sm border border-stone-200 space-y-2.5">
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
          <div class="flex items-center gap-1 bg-stone-100 p-1 rounded-lg ml-2 flex-wrap">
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
          <!-- Quotation GST selector (applied at the time of quotation) -->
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

          <!-- Download Excel (.xlsx) BoQ -->
          <button
            class="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 transition-colors flex items-center gap-1.5"
            (click)="downloadExcel()"
            title="Download multi-sheet Excel quotation matching demo workbook">
            <app-icon name="FileSpreadsheet" [size]="14" />
            <span>Excel BoQ</span>
          </button>

          <!-- Download PDF -->
          <button
            class="px-3.5 py-1.5 text-xs font-semibold rounded-lg text-white transition-colors flex items-center gap-1.5 shadow-sm"
            style="background:#5c4a1e"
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

        <!-- PDF / Quotation Theme Selector Row -->
        <div class="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] font-bold uppercase tracking-wider text-stone-500">PDF Theme:</span>
            <div class="flex items-center gap-1 bg-stone-100 p-1 rounded-xl flex-wrap">
              @for (theme of pdfThemes; track theme.id) {
                <button type="button"
                        (click)="setPdfTheme(theme.id)"
                        [class]="'px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ' +
                          (selectedTheme() === theme.id
                            ? 'bg-stone-900 text-white shadow-sm'
                            : 'text-stone-600 hover:text-stone-900 hover:bg-white/70')"
                        [title]="theme.description">
                  <app-icon [name]="theme.icon" [size]="13" />
                  <span>{{ theme.label }}</span>
                </button>
              }
            </div>
          </div>
          <span class="text-[11px] text-stone-400">Live preview &amp; PDF export reflect the selected theme</span>
        </div>
      </div>

      <!-- Shared Header Sub-Templates (Reused across all 4 PDF Themes) -->
      <ng-template #companyLogoBadge>
        @if (settings().companyLogo) {
          <img [src]="settings().companyLogo" [alt]="settings().companyName" class="h-12 max-w-[140px] object-contain rounded-lg" />
        } @else {
          <div class="w-12 h-12 rounded-xl flex items-center justify-center font-serif text-white font-bold text-lg shadow-sm"
               [style.background]="selectedTheme() === 'RIGHT' ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' : 'linear-gradient(135deg, #8c6a2e 0%, #5c4a1e 100%)'">
            LI
          </div>
        }
      </ng-template>

      <ng-template #clientInfoContent>
        <p class="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">CLIENT INFORMATION</p>
        <p class="font-bold text-stone-900 text-sm">{{ project()?.client?.name || 'Valued Client' }}</p>
        <p class="text-xs text-stone-600 mt-0.5">Phone: {{ project()?.client?.phone || '—' }}</p>
        <p class="text-xs text-stone-600">Email: {{ project()?.client?.email || '—' }}</p>
        <p class="text-xs text-stone-600 mt-0.5">Site: {{ project()?.client?.address || 'Hyderabad' }}</p>
      </ng-template>

      <ng-template #projectDetailsContent>
        <p class="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">PROJECT DETAILS</p>
        <p class="font-bold text-stone-900 text-sm">{{ project()?.name }}</p>
        <p class="text-xs text-stone-600 mt-0.5">Configuration: {{ project()?.propertyType || '3 BHK Luxury Residence' }}</p>
        <p class="text-xs text-stone-600">Quality Spec: {{ project()?.tier || 'Premium' }} Quality Tier</p>
        <p class="text-xs text-stone-600">Design Studio: {{ project()?.client?.designerName || 'LA ITALIYA Hyderabad' }}</p>
      </ng-template>

      <!-- QUOTATION DOCUMENT -->
      <div id="quotation-printable" [class]="themeStyles().docShellClass">

        <div class="no-print-break pdf-scope-start pdf-document-cover w-full" style="height:520px; display:block; overflow:hidden; background:linear-gradient(135deg,#1c1917,#44403c);">
          <div class="pdf-cover-overlay" style="position:relative; width:100%; background:linear-gradient(135deg,#1c1917,#44403c); color:white; display:flex; flex-direction:column; align-items:flex-start; justify-content:center; padding:48px;">
            <img src="assets/data/Logo-1.jpeg" alt="LA ITALIYA" style="position:absolute; top:40px; right:48px; width:420px; max-height:116px; object-fit:contain;" />
            <p class="pdf-cover-title" style="width:100%; color:white; font-size:26px; font-weight:900; line-height:1.15; letter-spacing:1px; margin:0 0 12px;">Quotation for {{ project()?.client?.name || 'Valued Client' }}</p>
            <p style="width:68%; color:#e7e5e4; font-size:12px; margin:0 0 22px;">{{ settings().companyTagline }}</p>
            <div style="width:100%; border-top:1px solid rgba(255,255,255,.3); padding-top:16px; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px;">
              <div style="padding:16px; border-radius:10px; background:rgba(255,255,255,.04);">
                <p style="color:#fcd34d; font-size:10px; font-weight:800; letter-spacing:1.5px; margin:0 0 10px;">CLIENT DETAILS</p>
                <p style="color:white; font-size:14px; font-weight:700; margin:0 0 5px;">{{ project()?.client?.name || 'Valued Client' }}</p>
                <p style="color:#e7e5e4; font-size:11px; margin:0 0 4px;">Phone: {{ project()?.client?.phone || '—' }}</p>
                <p style="color:#e7e5e4; font-size:11px; margin:0 0 4px; overflow-wrap:anywhere;">Email: {{ project()?.client?.email || '—' }}</p>
                <p style="color:#e7e5e4; font-size:11px; line-height:1.4; margin:0;">Address: {{ project()?.client?.address || '—' }}{{ project()?.client?.city ? ', ' + project()?.client?.city : '' }}</p>
              </div>
              <div style="padding:16px; border-radius:10px; background:rgba(255,255,255,.04);">
                <p style="color:#fcd34d; font-size:10px; font-weight:800; letter-spacing:1.5px; margin:0 0 10px;">PROJECT DETAILS</p>
                <p style="color:white; font-size:14px; font-weight:700; margin:0 0 5px;">{{ project()?.name || 'Interior Design Project' }}</p>
                <p style="color:#e7e5e4; font-size:11px; margin:0 0 4px;">Property: {{ project()?.propertyType || '—' }}</p>
                <p style="color:#e7e5e4; font-size:11px; margin:0 0 4px;">Carpet area: {{ project()?.carpetArea || '—' }} sq. ft.</p>
                <p style="color:#e7e5e4; font-size:11px; margin:0 0 4px;">Quality: {{ project()?.tier || '—' }}</p>
                <p style="color:#e7e5e4; font-size:11px; margin:0;">Designer: {{ project()?.client?.designerName || settings().companyName }}</p>
              </div>
            </div>
            <p style="width:100%; color:#e7e5e4; font-size:10px; margin:16px 0 0;">QUOTATION {{ project()?.quotationNumber || 'Draft' }} &nbsp;·&nbsp; {{ quotationDate() }} &nbsp;·&nbsp; Valid {{ project()?.validUntil || '30 days' }}</p>
            <p style="width:100%; color:#d6d3d1; font-size:9px; margin:10px 0 0;">{{ settings().companyAddress }}<br/>{{ settings().companyPhone }} &nbsp;·&nbsp; {{ settings().companyEmail }} &nbsp;·&nbsp; GSTIN {{ settings().companyGST }}</p>
          </div>
        </div>

        <!-- HEADER BLOCK: Company Info & Quotation Meta (4 Theme Layouts) -->
        <div class="pdf-document-header">
        @switch (selectedTheme()) {
          @case ('CENTER') {
            <div class="flex flex-col items-center text-center gap-4 mb-8 pb-6 border-b-2 border-amber-800/60">
              <div class="flex flex-col items-center gap-2">
                <ng-container *ngTemplateOutlet="companyLogoBadge" />
                <div>
                  <p class="font-extrabold text-stone-900 text-xl tracking-wide leading-tight">{{ settings().companyName }}</p>
                  <p class="text-xs text-amber-800 font-semibold tracking-wider uppercase mt-0.5">{{ settings().companyTagline }}</p>
                </div>
              </div>
              <div class="text-xs text-stone-600 max-w-2xl">
                <p class="leading-snug">{{ settings().companyAddress }}</p>
                <p class="mt-0.5">Phone: {{ settings().companyPhone }} | Email: {{ settings().companyEmail }} | Web: {{ settings().companyWebsite }}</p>
                <p class="text-stone-900 font-bold mt-1">GSTIN: {{ settings().companyGST }}</p>
              </div>
              <div class="w-full max-w-md pt-2">
                <div class="border-2 border-amber-800 rounded-xl px-5 py-2 inline-block mb-2 bg-amber-50/70">
                  <p class="text-xs font-extrabold uppercase tracking-widest text-stone-900">
                    {{ project()?.status === 'Approved' ? 'COMMERCIAL TAX INVOICE' : 'INTERIOR DESIGN QUOTATION' }}
                  </p>
                  <p class="text-[11px] font-bold text-amber-900 tracking-wide uppercase">
                    STATUS: {{ project()?.status ?? 'DRAFT' }}
                  </p>
                </div>
                <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-stone-600">
                  <span class="font-bold text-stone-900">Ref: {{ project()?.quotationNumber }}</span>
                  <span>Date: {{ quotationDate() }}</span>
                  <span>Valid Until: {{ project()?.validUntil || '30 days' }}</span>
                </div>
              </div>
            </div>

            <!-- CLIENT & PROPERTY BLOCK (Centered Royal) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-amber-50/40 rounded-xl p-4 border border-amber-200 mb-8 text-center">
              <div><ng-container *ngTemplateOutlet="clientInfoContent" /></div>
              <div><ng-container *ngTemplateOutlet="projectDetailsContent" /></div>
            </div>
          }

          @case ('RIGHT') {
            <div class="flex flex-col sm:flex-row-reverse justify-between items-start gap-6 mb-8 pb-6 border-b-2 border-slate-800">
              <div class="w-full sm:w-auto sm:text-right">
                <div class="flex items-center sm:flex-row-reverse gap-3.5 mb-2.5">
                  <ng-container *ngTemplateOutlet="companyLogoBadge" />
                  <div>
                    <p class="font-extrabold text-slate-900 text-xl tracking-wide leading-tight">{{ settings().companyName }}</p>
                    <p class="text-xs text-slate-600 font-semibold tracking-wider uppercase">{{ settings().companyTagline }}</p>
                  </div>
                </div>
                <p class="text-xs text-slate-600 leading-snug">{{ settings().companyAddress }}</p>
                <p class="text-xs text-slate-600 mt-0.5">Phone: {{ settings().companyPhone }} | Email: {{ settings().companyEmail }} | Web: {{ settings().companyWebsite }}</p>
                <p class="text-xs text-slate-900 font-bold mt-1">GSTIN: {{ settings().companyGST }}</p>
              </div>

              <div class="text-left w-full sm:w-auto">
                <div class="border-2 border-slate-800 rounded-lg px-4 py-2 inline-block mb-2 bg-slate-50">
                  <p class="text-xs font-extrabold uppercase tracking-widest text-slate-900">
                    {{ project()?.status === 'Approved' ? 'COMMERCIAL TAX INVOICE' : 'INTERIOR DESIGN QUOTATION' }}
                  </p>
                  <p class="text-[11px] font-bold text-slate-600 tracking-wide uppercase">
                    STATUS: {{ project()?.status ?? 'DRAFT' }}
                  </p>
                </div>
                <p class="text-xs font-bold text-slate-900">Ref: {{ project()?.quotationNumber }}</p>
                <p class="text-xs text-slate-500">Date: {{ quotationDate() }}</p>
                <p class="text-xs text-slate-500">Valid Until: {{ project()?.validUntil || '30 days' }}</p>
              </div>
            </div>

            <!-- CLIENT & PROPERTY BLOCK (Right Align - Reversed Columns) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-lg p-4 border border-slate-200 mb-8">
              <div><ng-container *ngTemplateOutlet="projectDetailsContent" /></div>
              <div class="sm:text-right"><ng-container *ngTemplateOutlet="clientInfoContent" /></div>
            </div>
          }

          @case ('EXECUTIVE') {
            <div class="bg-stone-900 text-white rounded-xl p-6 mb-8 border-b-4 border-amber-500 flex flex-col sm:flex-row justify-between items-start gap-6">
              <div>
                <div class="flex items-center gap-3.5 mb-2.5">
                  <ng-container *ngTemplateOutlet="companyLogoBadge" />
                  <div>
                    <p class="font-extrabold text-white text-xl tracking-wide leading-tight">{{ settings().companyName }}</p>
                    <p class="text-xs text-amber-300 font-semibold tracking-wider uppercase">{{ settings().companyTagline }}</p>
                  </div>
                </div>
                <p class="text-xs text-stone-300 leading-snug">{{ settings().companyAddress }}</p>
                <p class="text-xs text-stone-300 mt-0.5">Phone: {{ settings().companyPhone }} | Email: {{ settings().companyEmail }} | Web: {{ settings().companyWebsite }}</p>
                <p class="text-xs text-amber-300 font-bold mt-1">GSTIN: {{ settings().companyGST }}</p>
              </div>

              <div class="text-left sm:text-right w-full sm:w-auto">
                <div class="border border-amber-400/70 rounded-lg px-4 py-2 inline-block mb-2 bg-stone-800">
                  <p class="text-xs font-extrabold uppercase tracking-widest text-white">
                    {{ project()?.status === 'Approved' ? 'COMMERCIAL TAX INVOICE' : 'INTERIOR DESIGN QUOTATION' }}
                  </p>
                  <p class="text-[11px] font-bold text-amber-300 tracking-wide uppercase">
                    STATUS: {{ project()?.status ?? 'DRAFT' }}
                  </p>
                </div>
                <p class="text-xs font-bold text-white">Ref: {{ project()?.quotationNumber }}</p>
                <p class="text-xs text-stone-300">Date: {{ quotationDate() }}</p>
                <p class="text-xs text-stone-300">Valid Until: {{ project()?.validUntil || '30 days' }}</p>
              </div>
            </div>

            <!-- CLIENT & PROPERTY BLOCK (Executive Split Cards) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              <div class="p-4 rounded-r-xl bg-stone-50/70 border border-stone-200 border-l-4 border-l-amber-700">
                <ng-container *ngTemplateOutlet="clientInfoContent" />
              </div>
              <div class="p-4 rounded-r-xl bg-stone-50/70 border border-stone-200 border-l-4 border-l-amber-700">
                <ng-container *ngTemplateOutlet="projectDetailsContent" />
              </div>
            </div>
          }

          @default {
            <div class="flex flex-col sm:flex-row justify-between items-start gap-6 mb-8 pb-6 border-b-2 border-stone-800">
              <div>
                <div class="flex items-center gap-3.5 mb-2.5">
                  <ng-container *ngTemplateOutlet="companyLogoBadge" />
                  <div>
                    <p class="font-extrabold text-stone-900 text-xl tracking-wide leading-tight">{{ settings().companyName }}</p>
                    <p class="text-xs text-amber-900 font-semibold tracking-wider uppercase">{{ settings().companyTagline }}</p>
                  </div>
                </div>
                <p class="text-xs text-stone-600 leading-snug">{{ settings().companyAddress }}</p>
                <p class="text-xs text-stone-600 mt-0.5">Phone: {{ settings().companyPhone }} | Email: {{ settings().companyEmail }} | Web: {{ settings().companyWebsite }}</p>
                <p class="text-xs text-stone-900 font-bold mt-1">GSTIN: {{ settings().companyGST }}</p>
              </div>

              <div class="text-left sm:text-right w-full sm:w-auto">
                <div class="border-2 border-stone-900 rounded-xl px-4 py-2 inline-block mb-2 bg-stone-50">
                  <p class="text-xs font-extrabold uppercase tracking-widest text-stone-900">
                    {{ project()?.status === 'Approved' ? 'COMMERCIAL TAX INVOICE' : 'INTERIOR DESIGN QUOTATION' }}
                  </p>
                  <p class="text-[11px] font-bold text-amber-900 tracking-wide uppercase">
                    STATUS: {{ project()?.status ?? 'DRAFT' }}
                  </p>
                </div>
                <p class="text-xs font-bold text-stone-900">Ref: {{ project()?.quotationNumber }}</p>
                <p class="text-xs text-stone-500">Date: {{ quotationDate() }}</p>
                <p class="text-xs text-stone-500">Valid Until: {{ project()?.validUntil || '30 days' }}</p>
              </div>
            </div>

            <!-- CLIENT & PROPERTY BLOCK (Classic Left) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-50/90 rounded-xl p-4 border border-stone-200 mb-8">
              <div><ng-container *ngTemplateOutlet="clientInfoContent" /></div>
              <div class="sm:text-right"><ng-container *ngTemplateOutlet="projectDetailsContent" /></div>
            </div>
          }
        }
        </div>

        <!-- Reusable Work Scope Printable Section (Manual Works & Modular Woodwork) -->
        <ng-template #workScopePrintSection let-ws let-title="title" let-addonLines="addonLines" let-includeClientNote="includeClientNote" let-grandLabel="grandLabel" let-savingsLabel="savingsLabel" let-baseLabel="baseLabel" let-addonsTotalLabel="addonsTotalLabel" let-preTaxTotalLabel="preTaxTotalLabel" let-groupHeaderClass="groupHeaderClass" let-groupSubtotalClass="groupSubtotalClass" let-groupLabel="groupLabel" let-showRoomSubtotals="showRoomSubtotals" let-showGroupSubtotals="showGroupSubtotals">
          @if (ws) {
            <div class="mb-10">
              <div [class]="themeStyles().sectionHeaderClass">
                <div [class]="themeStyles().sectionTitleRowClass">
                  <span [class]="themeStyles().sectionDotClass"></span>
                  <h3 [class]="themeStyles().sectionTitleClass">{{ title }}</h3>
                </div>
                <div class="flex items-center gap-3">
                  @if (ws.grandTotalStandard > ws.grandTotalDiscounted) {
                    <span class="text-sm font-semibold text-stone-400 line-through">{{ formatCurrency(ws.grandTotalStandard) }}</span>
                  }
                  <span class="text-base font-extrabold text-amber-300 px-2 py-0.5 rounded bg-amber-900/40">{{ formatCurrency(ws.grandTotalDiscounted) }}</span>
                </div>
              </div>

              <!-- Main Work Table -->
              <div [class]="themeStyles().tableBoxClass">
                <table class="w-full text-left text-xs">
                  <thead [class]="themeStyles().tableHeadClass">
                    <tr>
                      <th class="py-2.5 px-2.5 w-8">#</th>
                      <th class="py-2.5 px-3">Product</th>
                      <th class="py-2.5 px-2">Quality</th>
                      <th class="py-2.5 px-3">External Finish</th>
                      <th class="py-2.5 px-2 text-center w-14">Width (ft)</th>
                      <th class="py-2.5 px-2 text-center w-14">Height (ft)</th>
                      <th class="py-2.5 px-3 text-right w-24">Total (₹)</th>
                      <th class="py-2.5 px-3 text-right w-24 font-bold">Discounted (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (room of ws.rooms; track room.id) {
                      @if (room.subtotalDiscounted > 0) {
                        @if (showRoomSubtotals !== false) {
                          <tr [class]="themeStyles().roomRowClass">
                            <td colspan="6" class="py-2 px-3 font-bold uppercase text-[11px] tracking-wider">
                              <span>{{ room.name }} Subtotal</span>
                            </td>
                            <td class="py-2 px-3 text-right opacity-75 font-semibold">{{ formatCurrency(room.subtotalStandard) }}</td>
                            <td class="py-2 px-3 text-right font-extrabold">{{ formatCurrency(room.subtotalDiscounted) }}</td>
                          </tr>
                        }

                        @for (group of room.groups; track group.id) {
                          @if (group.subtotalDiscounted > 0) {
                            <tr [class]="groupHeaderClass || themeStyles().groupRowClass">
                              <td class="py-2 px-3"></td>
                              <td colspan="5" class="py-2 px-3 font-bold text-[12px]">
                                @if (groupLabel) {
                                  <span class="mr-2 inline-block rounded bg-white/15 px-1.5 py-0.5 text-[9px] uppercase tracking-widest">{{ groupLabel }}</span>
                                }
                                <span class="uppercase tracking-wide">{{ group.name }}</span>
                                @if ((group.discountPercent ?? 0) > 0) {
                                  <span class="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{{ group.discountPercent }}% off</span>
                                }
                              </td>
                              <td class="py-2 px-3 text-right font-medium opacity-70">{{ formatCurrency(group.subtotalStandard) }}</td>
                              <td class="py-2 px-3 text-right font-extrabold">{{ formatCurrency(group.subtotalDiscounted) }}</td>
                            </tr>
                          @for (item of group.items; track item.id; let iIdx = $index) {
                          @if (item.standardPrice > 0 || item.discountedPrice > 0) {
                            <tr class="hover:bg-stone-50/50">
                              <td class="py-2 px-2.5 text-stone-400 font-mono text-[10px]">{{ iIdx + 1 }}</td>
                              <td class="py-2 px-3">
                                <p class="font-medium text-stone-800">
                                  {{ item.product }}
                                  @if (item.hinges && item.hingeBrand === 'Salice') {
                                    <span class="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">Salice</span>
                                  }
                                </p>
                                <p class="mt-0.5 text-stone-500 text-[10px] italic leading-snug">
                                  {{ workItemDescription(item) }}
                                </p>
                              </td>
                              <td class="py-2 px-2 text-stone-600 text-[11px] font-medium">{{ item.quality || project()?.tier || 'Standard' }}</td>
                              <td class="py-2 px-3 text-stone-600">{{ item.finish }}</td>
                              <td class="py-2 px-2 text-center text-stone-600">{{ item.width }}</td>
                              <td class="py-2 px-2 text-center text-stone-600">{{ item.height }}</td>
                              <td class="py-2 px-3 text-right text-stone-500">{{ formatCurrency(item.standardPrice) }}</td>
                              <td class="py-2 px-3 text-right font-bold text-stone-900">{{ formatCurrency(item.discountedPrice) }}</td>
                            </tr>
                          }
                        }
                        <!-- Group Subtotal Row -->
                        @if (showGroupSubtotals !== false) {
                          <tr [class]="groupSubtotalClass || 'border-t-2 border-amber-400 bg-amber-100'">
                            <td colspan="6" class="py-2 px-3 text-right text-[11px] font-extrabold text-stone-800 uppercase tracking-wide">{{ group.name }} Subtotal</td>
                            <td class="py-2 px-3 text-right text-[11px] text-stone-400 line-through font-semibold">{{ formatCurrency(group.subtotalStandard) }}</td>
                            <td class="py-2 px-3 text-right text-[12px] font-extrabold text-stone-900">{{ formatCurrency(group.subtotalDiscounted) }}</td>
                          </tr>
                        }
                          } <!-- end @if group.subtotalDiscounted > 0 -->
                        } <!-- end @for group -->
                      } <!-- end @if room.subtotalDiscounted > 0 -->
                    } <!-- end @for room -->
                    <!-- Base Subtotal Row (inside table, after all rooms) -->
                    <tr class="bg-stone-800 text-white">
                      <td colspan="6" class="py-3 px-3 font-extrabold uppercase text-[11px] tracking-wider">{{ baseLabel }}</td>
                      <td class="py-3 px-3 text-right text-[11px] opacity-60 font-semibold line-through">{{ formatCurrency(ws.subtotalStandard) }}</td>
                      <td class="py-3 px-3 text-right font-extrabold text-sm text-amber-300">{{ formatCurrency(ws.subtotalDiscounted) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Extras & Fixed Charges Table -->
              <div [class]="themeStyles().subTableBoxClass">
                <div [class]="themeStyles().subTableTitleClass">
                  Add-ons
                </div>
                <table class="w-full text-left text-xs">
                  <tbody class="divide-y divide-stone-100">
                    @for (line of addonLines; track line.id; let idx = $index) {
                      @if (line.total > 0) {
                        <tr>
                          <td class="py-2 px-4 text-stone-700">{{ idx + 1 }}. {{ line.label }}</td>
                          <td class="py-2 px-4 text-right font-semibold text-stone-900">{{ formatCurrency(line.total) }}</td>
                        </tr>
                      }
                    }
                    @if (includeClientNote) {
                      <tr>
                        <td class="py-2 px-4 text-stone-700">Counter top, granite, dado tiles — Client scope / Provided by civil contractor</td>
                        <td class="py-2 px-4 text-right text-stone-400">Client scope (₹0)</td>
                      </tr>
                    }
                    <tr class="bg-amber-100 font-bold border-t-2 border-amber-400">
                      <td class="py-2 px-4 text-stone-900">{{ addonsTotalLabel }}</td>
                      <td class="py-2 px-4 text-right text-stone-900">{{ formatCurrency(ws.extrasTotal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Totals Summary Block -->
              <div class="bg-stone-50 rounded-xl p-4 border border-stone-200 text-xs">
                <div class="space-y-1.5">
                  <div class="flex justify-between rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5">
                    <span class="text-stone-600">{{ preTaxTotalLabel }}</span>
                    <div class="space-x-4">
                      <span class="text-stone-400 line-through">{{ formatCurrency(ws.totalStandard) }}</span>
                      <span class="font-bold text-stone-900">{{ formatCurrency(ws.totalDiscounted) }}</span>
                    </div>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-stone-600">GST ({{ ws.gstPercent }}%):</span>
                    <div class="space-x-4">
                      <span class="text-stone-400">{{ formatCurrency(ws.gstStandard) }}</span>
                      <span class="font-bold text-stone-900">{{ formatCurrency(ws.gstDiscounted) }}</span>
                    </div>
                  </div>
                  <div class="flex justify-between text-sm font-extrabold rounded-lg border border-amber-400 bg-amber-100 px-3 py-2">
                    <span class="text-stone-900">{{ grandLabel }}</span>
                    <div class="space-x-4">
                      <span class="text-stone-400 line-through text-xs font-semibold">{{ formatCurrency(ws.grandTotalStandard) }}</span>
                      <span class="text-amber-950 text-base font-extrabold">{{ formatCurrency(ws.grandTotalDiscounted) }}</span>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          }
        </ng-template>

        <!-- Reusable Catalog Scope Printable Section (Accessories / Appliances / Others) -->
        <ng-template #catalogScopePrintSection let-items let-title="title" let-subtitle="subtitle" let-totalLabel="totalLabel" let-scopeTotal="scopeTotal" let-scopeStandardTotal="scopeStandardTotal" let-note="note">
          <div class="mb-10">
            <div [class]="themeStyles().sectionHeaderClass">
              <div [class]="themeStyles().sectionTitleRowClass">
                <span [class]="themeStyles().sectionDotClass"></span>
                <h3 [class]="themeStyles().sectionTitleClass">{{ title }}</h3>
              </div>
              <div class="flex items-center gap-3">
                @if (scopeStandardTotal > scopeTotal) {
                  <span class="text-sm font-semibold text-stone-400 line-through">{{ formatCurrency(scopeStandardTotal) }}</span>
                }
                <span class="text-base font-extrabold text-amber-300 px-2 py-0.5 rounded bg-amber-900/40">{{ formatCurrency(scopeTotal) }}</span>
              </div>
            </div>

            <div [class]="themeStyles().tableBoxClass">
              <table class="w-full text-left text-xs">
                <thead [class]="themeStyles().tableHeadClass">
                  <tr>
                    <th class="py-2.5 px-3 w-8">#</th>
                    <th class="py-2.5 px-4">Item</th>
                    <th class="py-2.5 px-3 text-right w-24">Rate (₹)</th>
                    <th class="py-2.5 px-3 text-center w-20">Qty</th>
                    <th class="py-2.5 px-4 text-right w-28 font-bold">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                  @for (acc of items; track acc.id; let idx = $index) {
                    <tr>
                      <td class="py-2 px-3 text-stone-400 font-mono">{{ idx + 1 }}</td>
                      <td class="py-2 px-4">
                        <p class="font-bold text-stone-900">{{ acc.name }}</p>
                        @if (acc.brand || acc.model) {
                          <p class="text-[10px] text-amber-700 font-semibold">{{ acc.brand }}{{ (acc.brand && acc.model) ? ' · ' : '' }}{{ acc.model }}</p>
                        }
                        @if (acc.description) {
                          <p class="mt-0.5 text-[10px] text-stone-600 leading-snug">{{ acc.description }}</p>
                        }
                      </td>
                      <td class="py-2 px-3 text-right text-stone-600">₹{{ acc.rate.toLocaleString('en-IN') }}</td>
                      <td class="py-2 px-3 text-center font-bold text-stone-900">{{ acc.quantity }}</td>
                      <td class="py-2 px-4 text-right font-extrabold text-stone-900">{{ formatCurrency(acc.total) }}</td>
                    </tr>
                  }
                  <tr class="bg-amber-100 font-bold border-t-2 border-amber-400">
                    <td colspan="4" class="py-2 px-4 text-stone-900">{{ totalLabel }}</td>
                    <td class="py-2 px-4 text-right text-stone-900 font-extrabold text-sm">{{ formatCurrency(scopeTotal) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            @if (note) {
              <p class="text-[11px] text-stone-500 italic">{{ note }}</p>
            }
          </div>
        </ng-template>

        <!-- Decorative rule separating header from scope sections -->
        <div class="pdf-section-divider my-6 border-t-2 border-stone-800"></div>

@if ((previewFilter() === 'ALL' || previewFilter() === 'CEILING') && project()?.scopes?.falseCeiling) {
          <div class="no-print-break pdf-scope-start w-full" style="height:260px; display:flex; flex-direction:row; overflow:hidden;">
            <!-- Left: solid red panel -->
            <div class="pdf-cover-overlay" style="width:45%; background:#8B1A1A; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px;">
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-bottom:12px;"></div>
              <p style="color:rgba(255,255,255,0.65); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:5px; margin:0 0 14px 0;">SCOPE 1</p>
              <p class="pdf-cover-title" style="color:white; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; text-align:center; line-height:1.25; margin:0;">FALSE<br/>CEILING</p>
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-top:12px;"></div>
            </div>
            <!-- Right: white background with image -->
            <div class="pdf-cover-image" style="width:55%; background:#fafafa; display:flex; align-items:center; justify-content:center; padding:12px;">
              <img class="pdf-cover-image-element" src="assets/data/false-ceiling.png" alt="False Ceiling" style="max-height:220px; max-width:100%; object-fit:contain;" />
            </div>
          </div>
        }
<!-- 1. FALSE CEILING SECTION                                       -->
        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'CEILING') && project()?.scopes?.falseCeiling) {
          @if (falseCeilingScope()) {
            <div class="mb-10">
              <div [class]="themeStyles().sectionHeaderClass">
                <div [class]="themeStyles().sectionTitleRowClass">
                  <span [class]="themeStyles().sectionDotClass"></span>
                  <h3 [class]="themeStyles().sectionTitleClass">Scope 1: False Ceiling Quotation</h3>
                </div>
                <div class="flex items-center gap-3">
                  @if ((falseCeilingScope()!.grandTotalStandard ?? falseCeilingScope()!.grandTotal) > falseCeilingScope()!.grandTotal) {
                    <span class="text-sm font-semibold text-stone-400 line-through">{{ formatCurrency(falseCeilingScope()!.grandTotalStandard!) }}</span>
                  }
                  <span class="text-base font-extrabold text-amber-300 px-2 py-0.5 rounded bg-amber-900/40">{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</span>
                </div>
              </div>

              <!-- Ceiling Rooms Table -->
              <div [class]="themeStyles().tableBoxClass">
                <table class="w-full text-left text-xs">
                  <thead [class]="themeStyles().tableHeadClass">
                    <tr>
                      <th class="py-2.5 px-3 w-8">#</th>
                      <th class="py-2.5 px-3">Room Space</th>
                      <th class="py-2.5 px-3">Description</th>
                      <th class="py-2.5 px-2 text-center w-16">Length (ft)</th>
                      <th class="py-2.5 px-2 text-center w-16">Width (ft)</th>
                      <th class="py-2.5 px-2 text-center w-24">Total Area (Sft)</th>
                      <th class="py-2.5 px-2 text-center w-20">Total RFT</th>
                      <th class="py-2.5 px-2 text-right w-20">Rate (₹)</th>
                      <th class="py-2.5 px-3 text-right w-28">Total Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (r of falseCeilingScope()!.rooms; track r.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-3 text-stone-400 font-mono">{{ idx + 1 }}</td>
                        <td class="py-2 px-3 font-semibold text-stone-800">{{ r.roomName }}</td>
                        <td class="py-2 px-3 text-stone-500 text-[11px] italic">{{ r.description || '' }}</td>
                        <td class="py-2 px-2 text-center text-stone-600">{{ r.length }}</td>
                        <td class="py-2 px-2 text-center text-stone-600">{{ r.width }}</td>
                        <td class="py-2 px-2 text-center font-bold text-stone-900 font-mono">{{ r.billableSft }}</td>
                        <td class="py-2 px-2 text-center text-amber-900 font-medium">{{ calcPreviewRoomTotalRft(r) || '-' }}</td>
                        <td class="py-2 px-2 text-right text-stone-600">₹{{ r.rate }}</td>
                        <td class="py-2 px-3 text-right font-bold text-stone-900">{{ formatCurrency(r.total) }}</td>
                      </tr>
                    }
                    <tr class="bg-amber-100 font-bold border-t-2 border-amber-400">
                      <td colspan="5" class="py-2 px-3 text-stone-900 uppercase text-[10px]">
                        FALSE CEILING ROOMS SUBTOTAL
                        @if ((falseCeilingScope()!.discountPercent ?? 0) > 0) {
                          <span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">{{ falseCeilingScope()!.discountPercent }}% Discount Applied</span>
                        }
                        :
                      </td>
                      <td class="py-2 px-2 text-center font-mono text-stone-900">{{ falseCeilingScope()!.totalBillableSft }} sft</td>
                      <td class="py-2 px-2 text-center font-mono text-amber-900">{{ previewCeilingTotalRft() }} rft</td>
                      <td></td>
                      <td class="py-2 px-3 text-right text-stone-900">
                        @if ((falseCeilingScope()!.discountPercent ?? 0) > 0 && (falseCeilingScope()!.roomsTotalStandard ?? 0) > 0) {
                          <span class="text-stone-400 line-through font-medium mr-1.5">{{ formatCurrency(falseCeilingScope()!.roomsTotalStandard!) }}</span>
                          <span class="text-emerald-800 font-extrabold">{{ formatCurrency(falseCeilingScope()!.roomsTotal) }}</span>
                        } @else {
                          <span>{{ formatCurrency(falseCeilingScope()!.roomsTotal) }}</span>
                        }
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Derived Technical Lines Table -->
              <div [class]="themeStyles().subTableBoxClass">
                <div [class]="themeStyles().subTableTitleClass">
                  Add-ons
                </div>
                <table class="w-full text-left text-xs">
                  <tbody class="divide-y divide-stone-100">
                    @for (line of ceilingAddonLinesVisible(); track line.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-4 text-stone-700">{{ idx + 1 }}. {{ line.label }}</td>
                        <td class="py-2 px-4 text-right font-semibold text-stone-900">{{ formatCurrency(line.total) }}</td>
                      </tr>
                    }
                    @if (falseCeilingScope()!.gstPercent > 0) {
                      <tr class="bg-stone-50/70">
                        <td colspan="2" class="py-2 px-4 text-stone-700 font-semibold">GST ({{ falseCeilingScope()!.gstPercent }}%):</td>
                        <td class="py-2 px-4 text-right font-semibold text-stone-900">{{ formatCurrency(falseCeilingScope()!.gstAmount) }}</td>
                      </tr>
                    }
                    <tr class="bg-amber-100 font-bold border-t-2 border-amber-400">
                      <td class="py-2 px-4 text-stone-900">FALSE CEILING GRAND TOTAL:</td>
                      <td class="py-2 px-4 text-right text-stone-900 text-sm font-extrabold">
                        @if ((falseCeilingScope()!.discountPercent ?? 0) > 0 && (falseCeilingScope()!.grandTotalStandard ?? 0) > falseCeilingScope()!.grandTotal) {
                          <span class="text-stone-400 line-through text-xs font-semibold mr-2">{{ formatCurrency(falseCeilingScope()!.grandTotalStandard!) }}</span>
                          <span class="text-amber-950">{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</span>
                        } @else {
                          <span>{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</span>
                        }
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          }
        }

        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'MANUAL_WORKS') && hasManualWorksContent()) {
          <div class="no-print-break pdf-scope-start w-full" style="height:260px; display:flex; flex-direction:row; overflow:hidden;">
            <!-- Left: solid red panel -->
            <div class="pdf-cover-overlay" style="width:45%; background:#8B1A1A; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px;">
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-bottom:12px;"></div>
              <p style="color:rgba(255,255,255,0.65); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:5px; margin:0 0 14px 0;">SCOPE 2</p>
              <p class="pdf-cover-title" style="color:white; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; text-align:center; line-height:1.25; margin:0;">MANUAL<br/>WORKS</p>
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-top:12px;"></div>
            </div>
            <!-- Right: white background with image -->
            <div class="pdf-cover-image" style="width:55%; background:#fafafa; display:flex; align-items:center; justify-content:center; padding:12px;">
              <img class="pdf-cover-image-element" src="assets/data/manual-work.png" alt="Manual Works" style="max-height:220px; max-width:100%; object-fit:contain;" />
            </div>
          </div>
        }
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
            preTaxTotalLabel: 'MANUAL WORKS SUBTOTAL BEFORE GST:',
            groupLabel: '',
            grandLabel: 'MANUAL WORKS GRAND TOTAL:',
            savingsLabel: 'YOU SAVE ON MANUAL WORKS:'
          }" />
        }

        <!-- ============================================================== -->
        @if (previewFilter() === 'ALL' || previewFilter() === 'MODULAR') {
          <div class="no-print-break pdf-scope-start w-full" style="height:260px; display:flex; flex-direction:row; overflow:hidden;">
            <!-- Left: solid red panel -->
            <div class="pdf-cover-overlay" style="width:45%; background:#8B1A1A; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px;">
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-bottom:12px;"></div>
              <p style="color:rgba(255,255,255,0.65); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:5px; margin:0 0 14px 0;">SCOPE 3</p>
              <p class="pdf-cover-title" style="color:white; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; text-align:center; line-height:1.25; margin:0;">MODULAR<br/>WOODWORK</p>
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-top:12px;"></div>
            </div>
            <!-- Right: white background with image -->
            <div class="pdf-cover-image" style="width:55%; background:#fafafa; display:flex; align-items:center; justify-content:center; padding:12px;">
              <img class="pdf-cover-image-element" src="assets/data/Modular-work.png" alt="Modular Woodwork" style="max-height:220px; max-width:100%; object-fit:contain;" />
            </div>
          </div>
        }
<!-- 3. MODULAR WOODWORK SECTION                                    -->
        <!-- ============================================================== -->
        @if (previewFilter() === 'ALL' || previewFilter() === 'MODULAR') {
          <ng-container *ngTemplateOutlet="workScopePrintSection; context: {
            $implicit: woodworkScope(),
            title: 'Scope 3: Modular Woodwork Quotation',
            addonLines: modularAddonLines(),
            includeClientNote: true,
            baseLabel: 'WOODWORK BASE SUB-TOTAL:',
            addonsTotalLabel: 'MODULAR WOODWORK ADD-ONS SUBTOTAL:',
            preTaxTotalLabel: 'MODULAR WOODWORK SUBTOTAL BEFORE GST:',
            groupHeaderClass: 'bg-stone-800 text-white font-bold border-t-4 border-amber-500',
            groupSubtotalClass: 'border-y-2 border-amber-500 bg-amber-100',
            showRoomSubtotals: false,
            showGroupSubtotals: false,
            grandLabel: 'MODULAR GRAND TOTAL:',
            savingsLabel: 'YOU SAVE ON MODULAR WORK:'
          }" />
        }

        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'ACCESSORIES') && project()?.scopes?.accessories && hasSelectedAccessories()) {
          <div class="no-print-break pdf-scope-start w-full" style="height:260px; display:flex; flex-direction:row; overflow:hidden;">
            <!-- Left: solid red panel -->
            <div class="pdf-cover-overlay" style="width:45%; background:#8B1A1A; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px;">
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-bottom:12px;"></div>
              <p style="color:rgba(255,255,255,0.65); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:5px; margin:0 0 14px 0;">SCOPE 4</p>
              <p class="pdf-cover-title" style="color:white; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; text-align:center; line-height:1.25; margin:0;">ACCESSORIES</p>
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-top:12px;"></div>
            </div>
            <!-- Right: white background with image -->
            <div class="pdf-cover-image" style="width:55%; background:#fafafa; display:flex; align-items:center; justify-content:center; padding:12px;">
              <img class="pdf-cover-image-element" src="assets/data/home-accessories.png" alt="Accessories" style="max-height:220px; max-width:100%; object-fit:contain;" />
            </div>
          </div>
        }
<!-- 4. ACCESSORIES SECTION                                         -->
        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'ACCESSORIES') && project()?.scopes?.accessories && hasSelectedAccessories()) {
          <ng-container *ngTemplateOutlet="catalogScopePrintSection; context: {
            $implicit: selectedAccessories(),
            title: 'Scope 4: Modular Kitchen Accessories',
            subtitle: 'Included in Consolidated Quote Total',
            totalLabel: 'ACCESSORIES TOTAL:',
            scopeTotal: accessoryScope()!.total,
            scopeStandardTotal: accessoryScope()!.subtotalStandard ?? accessoryScope()!.total,
            note: ''
          }" />
        }

        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'APPLIANCES') && project()?.scopes?.appliances && hasSelectedAppliances()) {
          <div class="no-print-break pdf-scope-start w-full" style="height:260px; display:flex; flex-direction:row; overflow:hidden;">
            <!-- Left: solid red panel -->
            <div class="pdf-cover-overlay" style="width:45%; background:#8B1A1A; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px;">
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-bottom:12px;"></div>
              <p style="color:rgba(255,255,255,0.65); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:5px; margin:0 0 14px 0;">SCOPE 5</p>
              <p class="pdf-cover-title" style="color:white; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; text-align:center; line-height:1.25; margin:0;">APPLIANCES</p>
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-top:12px;"></div>
            </div>
            <!-- Right: white background with image -->
            <div class="pdf-cover-image" style="width:55%; background:#fafafa; display:flex; align-items:center; justify-content:center; padding:12px;">
              <img class="pdf-cover-image-element" src="assets/data/home-appliances.png" alt="Appliances" style="max-height:220px; max-width:100%; object-fit:contain;" />
            </div>
          </div>
        }
<!-- 5. APPLIANCES SECTION                                          -->
        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'APPLIANCES') && project()?.scopes?.appliances && hasSelectedAppliances()) {
          <ng-container *ngTemplateOutlet="catalogScopePrintSection; context: {
            $implicit: selectedAppliances(),
            title: 'Scope 5: Kitchen & Home Appliances',
            subtitle: 'Included in Consolidated Quote Total',
            totalLabel: 'APPLIANCES TOTAL:',
            scopeTotal: appliancesScope()!.total,
            scopeStandardTotal: appliancesScope()!.subtotalStandard ?? appliancesScope()!.total,
            note: ''
          }" />
        }

        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'OTHERS') && project()?.scopes?.others && hasSelectedOthers()) {
          <div class="no-print-break pdf-scope-start w-full" style="height:260px; display:flex; flex-direction:row; overflow:hidden;">
            <!-- Left: solid red panel -->
            <div class="pdf-cover-overlay" style="width:45%; background:#8B1A1A; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px;">
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-bottom:12px;"></div>
              <p style="color:rgba(255,255,255,0.65); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:5px; margin:0 0 14px 0;">SCOPE 6</p>
              <p class="pdf-cover-title" style="color:white; font-size:24px; font-weight:900; text-transform:uppercase; letter-spacing:2px; text-align:center; line-height:1.25; margin:0;">OTHERS</p>
              <div style="width:50px; height:3px; background:rgba(255,255,255,0.35); margin-top:12px;"></div>
            </div>
            <!-- Right: white background with image -->
            <div class="pdf-cover-image" style="width:55%; background:#fafafa; display:flex; align-items:center; justify-content:center; padding:12px;">
              <img class="pdf-cover-image-element" src="assets/data/other-household.png" alt="Others" style="max-height:220px; max-width:100%; object-fit:contain;" />
            </div>
          </div>
        }
<!-- 6. OTHERS SECTION                                              -->
        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'OTHERS') && project()?.scopes?.others && hasSelectedOthers()) {
          <ng-container *ngTemplateOutlet="catalogScopePrintSection; context: {
            $implicit: selectedOthers(),
            title: 'Scope 6: Other Works & Bought-out Items',
            subtitle: 'Included in Consolidated Quote Total',
            totalLabel: 'OTHERS TOTAL:',
            scopeTotal: othersScope()!.total,
            scopeStandardTotal: othersScope()!.subtotalStandard ?? othersScope()!.total,
            note: ''
          }" />
        }

        <!-- ============================================================== -->
        <!-- 7. CONSOLIDATED SCOPE BREAKDOWN & PAYMENT SCHEDULE             -->
        <!-- ============================================================== -->
        <div [class]="themeStyles().summaryBannerClass">
          <div class="flex items-center justify-between pb-3 border-b border-white/15 mb-4">
            <h3 [class]="'text-xs font-bold uppercase tracking-wider ' + themeStyles().summaryAccentClass">Total Project Scope Investment</h3>
            <span class="text-xs text-stone-300">Values inclusive of all extras &amp; GST</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs mb-4">
            <div>
              <span class="text-stone-400">1. False Ceiling Work:</span>
              @if (project()?.scopes?.falseCeiling) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</p>
                <p class="text-[10px] text-stone-400"
                   [class.line-through]="(falseCeilingScope()?.grandTotalStandard ?? falseCeilingScope()?.grandTotal ?? 0) > (falseCeilingScope()?.grandTotal ?? 0)">
                  Std: {{ formatCurrency(falseCeilingScope()?.grandTotalStandard ?? falseCeilingScope()?.grandTotal ?? 0) }}
                </p>
                <p class="text-[10px] text-stone-400">{{ falseCeilingScope()?.totalBillableSft }} sft coverage</p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Selected</p>
                <p class="text-[10px] text-stone-500">Excluded from quote</p>
              }
            </div>
            <div>
              <span class="text-stone-400">2. Manual Works:</span>
              @if (hasManualWorksContent()) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(manualWorksScope()?.grandTotalDiscounted || 0) }}</p>
                <p class="text-[10px] text-stone-400"
                   [class.line-through]="(manualWorksScope()?.grandTotalStandard ?? manualWorksScope()?.grandTotalDiscounted ?? 0) > (manualWorksScope()?.grandTotalDiscounted ?? 0)">
                  Std: {{ formatCurrency(manualWorksScope()?.grandTotalStandard ?? manualWorksScope()?.grandTotalDiscounted ?? 0) }}
                </p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Added</p>
                <p class="text-[10px] text-stone-500">₹0 in quote</p>
              }
            </div>
            <div>
              <span class="text-stone-400">3. Modular Woodwork:</span>
              <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</p>
              <p class="text-[10px] text-stone-400"
                 [class.line-through]="(woodworkScope()?.grandTotalStandard ?? woodworkScope()?.grandTotalDiscounted ?? 0) > (woodworkScope()?.grandTotalDiscounted ?? 0)">
                Std: {{ formatCurrency(woodworkScope()?.grandTotalStandard ?? woodworkScope()?.grandTotalDiscounted ?? 0) }}
              </p>
            </div>
            <div>
              <span class="text-stone-400">4. Kitchen Accessories:</span>
              @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(accessoryScope()?.total || 0) }}</p>
                <p class="text-[10px] text-stone-400"
                   [class.line-through]="(accessoryScope()?.subtotalStandard ?? accessoryScope()?.total ?? 0) > (accessoryScope()?.total ?? 0)">
                  Std: {{ formatCurrency(accessoryScope()?.subtotalStandard ?? accessoryScope()?.total ?? 0) }}
                </p>
                <p class="text-[10px] text-stone-400">{{ selectedAccessories().length }} items</p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Selected</p>
                <p class="text-[10px] text-stone-500">Excluded from quote</p>
              }
            </div>
            <div>
              <span class="text-stone-400">5. Appliances:</span>
              @if (project()?.scopes?.appliances && (appliancesScope()?.total || 0) > 0) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(appliancesScope()?.total || 0) }}</p>
                <p class="text-[10px] text-stone-400"
                   [class.line-through]="(appliancesScope()?.subtotalStandard ?? appliancesScope()?.total ?? 0) > (appliancesScope()?.total ?? 0)">
                  Std: {{ formatCurrency(appliancesScope()?.subtotalStandard ?? appliancesScope()?.total ?? 0) }}
                </p>
                <p class="text-[10px] text-stone-400">{{ selectedAppliances().length }} items</p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Selected</p>
                <p class="text-[10px] text-stone-500">Excluded from quote</p>
              }
            </div>
            <div>
              <span class="text-stone-400">6. Others:</span>
              @if (project()?.scopes?.others && (othersScope()?.total || 0) > 0) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(othersScope()?.total || 0) }}</p>
                <p class="text-[10px] text-stone-400"
                   [class.line-through]="(othersScope()?.subtotalStandard ?? othersScope()?.total ?? 0) > (othersScope()?.total ?? 0)">
                  Std: {{ formatCurrency(othersScope()?.subtotalStandard ?? othersScope()?.total ?? 0) }}
                </p>
                <p class="text-[10px] text-stone-400">{{ selectedOthers().length }} items</p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Selected</p>
                <p class="text-[10px] text-stone-500">Excluded from quote</p>
              }
            </div>
          </div>

          <div class="pt-4 border-t border-white/15 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <span class="text-stone-300 text-xs uppercase font-bold">Consolidated Contract Value:</span>
              <p [class]="'text-2xl font-extrabold ' + themeStyles().summaryAccentClass">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</p>
            </div>
            <div class="sm:text-right">
              @if (combinedTotals().savingsAmount > 0) {
                <span class="inline-block px-3 py-1 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-300 font-bold text-xs">
                  Total Savings: {{ formatCurrency(combinedTotals().savingsAmount) }}
                </span>
              }
            </div>
          </div>
        </div>

        <!-- PAYMENT SCHEDULE TABLE -->
        <div [class]="themeStyles().subTableBoxClass + ' !mb-8'">
          <div [class]="themeStyles().subTableTitleClass">
            Commercial Payment Milestone Schedule
          </div>
          <table class="w-full text-left text-xs">
            <tbody class="divide-y divide-stone-100">
              @for (m of project()?.paymentSchedule ?? []; track m.id) {
                <tr>
                  <td class="py-2 px-4 font-semibold text-stone-800">{{ m.label }}</td>
                  <td class="py-2 px-4 text-stone-500 text-[11px]">{{ m.notes }}</td>
                  <td class="py-2 px-4 text-right font-extrabold text-stone-900">{{ formatCurrency(m.amount) }}</td>
                </tr>
              }
              <tr class="bg-amber-100 font-bold border-t-2 border-amber-400">
                <td colspan="2" class="py-2 px-4 text-stone-900 uppercase">TOTAL MILESTONE AMOUNT:</td>
                <td class="py-2 px-4 text-right text-stone-900 text-sm font-extrabold">{{ formatCurrency(paymentMilestoneTotal()) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- BANK DETAILS & T&C -->
        <div class="grid grid-cols-1 gap-6 mb-8 text-xs">
          <!-- Bank Details -->
          <div [class]="themeStyles().infoCardClass">
            <p class="font-bold text-stone-900 text-xs uppercase tracking-wider mb-2">NEFT / RTGS BANK TRANSFER DETAILS</p>
            <p class="text-stone-700"><strong>Bank Name:</strong> {{ settings().bankName || 'HDFC Bank' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>Account Name:</strong> {{ settings().companyName }}</p>
            <p class="text-stone-700 mt-0.5"><strong>Account Number:</strong> {{ settings().accountNumber || '50200012345678' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>IFSC Code:</strong> {{ settings().ifscCode || 'HDFC0001234' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>Branch:</strong> {{ settings().branch || 'Jubilee Hills, Hyderabad' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>GSTIN:</strong> {{ settings().companyGST }}</p>
          </div>

          <!-- Material Spec Summary -->
          <div [class]="themeStyles().infoCardClass">
            <p class="font-bold text-stone-900 text-xs uppercase tracking-wider mb-2">MATERIAL SPECIFICATION STANDARDS</p>
            <ul class="space-y-1 text-stone-600 list-disc list-inside">
              <li><strong>Carcass:</strong> 100% BWP Marine Plywood for wet zones; HDHMR / BWP for dry zones.</li>
              <li><strong>Hardware:</strong> 100% Hettich / Hafele soft-close hinges &amp; Quadro drawer runners.</li>
              <li><strong>Shutters:</strong> 1mm High-pressure gloss/matte laminates, polymer, or tinted profile glass.</li>
              <li><strong>Ceiling:</strong> Saint-Gobain Gypsum with GI perimeter channel framing.</li>
              <li><strong>Warranty:</strong> 10 years comprehensive warranty on modular woodwork against manufacturing defects.</li>
            </ul>
          </div>
        </div>

        <!-- TERMS & CONDITIONS LIST -->
        <div [class]="themeStyles().termsCardClass">
          <p class="font-bold text-stone-900 uppercase tracking-wider text-xs mb-2">TERMS &amp; CONDITIONS</p>
          <ol class="space-y-1 list-decimal list-inside">
            @for (t of settings().termsAndConditions; track t) {
              <li>{{ t }}</li>
            }
          </ol>
        </div>

        <!-- SIGNATURES BLOCK -->
        <div [class]="themeStyles().signatureGridClass">
          <div [class]="themeStyles().signatureLeftClass">
            <div class="h-16 border-b border-dashed border-stone-400 mb-2"></div>
            <p class="font-bold text-stone-900">Customer Acceptance &amp; Sign-off</p>
            <p class="text-stone-500 text-[10px]">Name: {{ project()?.client?.name || 'Authorized Signatory' }}</p>
            <p class="text-stone-400 text-[10px]">Date:</p>
          </div>
          <div [class]="themeStyles().signatureRightClass">
            <div class="h-16 border-b border-dashed border-stone-400 mb-2"></div>
            <p class="font-bold text-stone-900">For {{ settings().companyName }}</p>
            <p class="text-stone-500 text-[10px]">Authorized Design Studio Signatory</p>
            <p class="text-stone-400 text-[10px]">Company Stamp &amp; Signature</p>
          </div>
        </div>

      </div>

    </div>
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
  previewFilter = signal<'ALL' | 'CEILING' | 'MANUAL_WORKS' | 'MODULAR' | 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS'>('ALL');

  statuses: Array<'Draft' | 'Sent' | 'Approved'> = ['Draft', 'Sent', 'Approved'];
  readonly pdfThemes: Array<{ id: QuotationPdfTheme; label: string; icon: string; description: string }> = [
    { id: 'LEFT', label: 'Classic Left', icon: 'AlignLeft', description: 'Left-aligned company header with warm gold & charcoal styling' },
    { id: 'CENTER', label: 'Center Align', icon: 'AlignCenter', description: 'Centered royal header, centered titles & champagne highlights' },
    { id: 'RIGHT', label: 'Right Align', icon: 'AlignRight', description: 'Right-aligned company header with architectural slate palette' },
    { id: 'EXECUTIVE', label: 'Executive Banner', icon: 'LayoutTemplate', description: 'Full-width dark hero header with framed gold accent sections' },
  ];

  project = computed(() => this.projectService.getProject(this.projectId()));
  settings = computed(() => this.settingsService.settings());
  selectedTheme = computed<QuotationPdfTheme>(() => this.project()?.pdfTheme ?? 'LEFT');

  themeStyles = computed(() => {
    switch (this.selectedTheme()) {
      case 'CENTER':
        return {
          docShellClass: 'bg-white rounded-2xl shadow-card max-w-5xl mx-auto p-8 sm:p-10 font-sans text-xs border-2 border-amber-200 border-t-4 border-t-amber-800',
          sectionHeaderClass: 'flex items-center justify-between px-4 py-2.5 rounded-lg bg-amber-900 text-white mb-4',
          sectionTitleRowClass: 'flex items-center justify-center gap-2',
          sectionDotClass: 'w-2 h-2 rounded-full bg-amber-200',
          sectionTitleClass: 'text-sm font-bold uppercase tracking-wider text-white',
          sectionSubtitleClass: 'text-xs font-semibold text-amber-200',
          tableBoxClass: 'overflow-x-auto border border-amber-200 rounded-xl mb-4',
          tableHeadClass: 'bg-amber-900 text-[10px] uppercase font-bold text-amber-50 tracking-wider border-b border-amber-900',
          roomRowClass: 'bg-amber-50/70 font-bold text-amber-950 border-t border-amber-200',
          groupRowClass: 'bg-amber-100 text-amber-950 font-bold border-t border-amber-200',
          subtotalBarClass: 'flex justify-between items-center py-2 px-4 bg-amber-50 border border-amber-200 rounded-lg text-xs font-bold text-amber-950 mb-4',
          subTableBoxClass: 'border border-amber-200 rounded-xl overflow-hidden mb-4',
          subTableTitleClass: 'bg-amber-50/80 px-4 py-2 border-b border-amber-200 font-bold text-amber-950 uppercase text-[10px] tracking-wider text-center',
          summaryBannerClass: 'mb-8 p-5 rounded-2xl bg-amber-950 text-white border-2 border-amber-700/60',
          summaryAccentClass: 'text-amber-400',
          infoCardClass: 'p-4 rounded-xl bg-amber-50/30 border border-amber-200 text-center',
          termsCardClass: 'mb-10 text-[11px] text-stone-600 bg-amber-50/30 p-4 rounded-xl border border-amber-200',
          signatureGridClass: 'pt-8 border-t-2 border-amber-300 grid grid-cols-2 gap-8 text-xs text-center',
          signatureLeftClass: '',
          signatureRightClass: '',
        };
      case 'RIGHT':
        return {
          docShellClass: 'bg-white rounded-xl shadow-card max-w-5xl mx-auto p-8 sm:p-10 font-sans text-xs border border-slate-200 border-t-4 border-t-slate-800',
          sectionHeaderClass: 'flex items-center justify-between flex-row-reverse px-4 py-2.5 rounded-lg bg-slate-800 text-white mb-4',
          sectionTitleRowClass: 'flex items-center gap-2 flex-row-reverse',
          sectionDotClass: 'hidden',
          sectionTitleClass: 'text-sm font-bold uppercase tracking-wider text-white',
          sectionSubtitleClass: 'text-xs font-semibold text-slate-300',
          tableBoxClass: 'overflow-x-auto border border-slate-200 rounded-lg mb-4',
          tableHeadClass: 'bg-slate-800 text-[10px] uppercase font-bold text-white tracking-wider border-b border-slate-800',
          roomRowClass: 'bg-slate-100/90 font-bold text-slate-900 border-t border-slate-200',
          groupRowClass: 'bg-slate-200/60 text-slate-900 font-bold border-t border-slate-200',
          subtotalBarClass: 'flex justify-between items-center flex-row-reverse py-2 px-4 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 mb-4',
          subTableBoxClass: 'border border-slate-200 rounded-lg overflow-hidden mb-4',
          subTableTitleClass: 'bg-slate-800 px-4 py-2 border-b border-slate-800 font-bold text-white uppercase text-[10px] tracking-wider text-right',
          summaryBannerClass: 'mb-8 p-5 rounded-xl bg-slate-900 text-white',
          summaryAccentClass: 'text-sky-300',
          infoCardClass: 'p-4 rounded-lg bg-slate-50 border border-slate-200 text-right',
          termsCardClass: 'mb-10 text-[11px] text-slate-600 bg-slate-50 p-4 rounded-lg border border-slate-200 text-right',
          signatureGridClass: 'pt-8 border-t-2 border-slate-300 grid grid-cols-2 gap-8 text-xs',
          signatureLeftClass: 'order-2 text-right',
          signatureRightClass: 'order-1 text-left',
        };
      case 'EXECUTIVE':
        return {
          docShellClass: 'bg-white max-w-5xl mx-auto p-8 sm:p-10 font-sans text-xs',
          sectionHeaderClass: 'flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-900 text-white mb-3',
          sectionTitleRowClass: 'flex items-center gap-2',
          sectionDotClass: 'w-2.5 h-2.5 rounded-full bg-amber-400',
          sectionTitleClass: 'text-sm font-bold uppercase tracking-wider text-white',
          sectionSubtitleClass: 'text-xs font-semibold text-amber-300',
          tableBoxClass: 'overflow-x-auto border border-stone-300 rounded-lg mb-4',
          tableHeadClass: 'bg-stone-100 text-[10px] uppercase font-bold text-stone-900 tracking-wider border-b-2 border-stone-800',
          roomRowClass: 'bg-stone-50 font-bold text-stone-900 border-t border-stone-300',
          groupRowClass: 'bg-stone-200/70 text-stone-900 font-bold border-t border-stone-300',
          subtotalBarClass: 'flex justify-between items-center py-2 px-4 bg-stone-900 text-white rounded-lg text-xs font-bold mb-4',
          subTableBoxClass: 'border border-stone-300 rounded-lg overflow-hidden mb-4',
          subTableTitleClass: 'bg-stone-100 px-4 py-2 border-b-2 border-stone-800 font-bold text-stone-900 uppercase text-[10px] tracking-wider',
          summaryBannerClass: 'mb-8 p-5 rounded-xl bg-stone-900 text-white border-2 border-amber-500',
          summaryAccentClass: 'text-amber-400',
          infoCardClass: 'p-4 rounded-r-xl bg-stone-50/80 border border-stone-200 border-l-4 border-l-amber-700',
          termsCardClass: 'mb-10 text-[11px] text-stone-600 bg-stone-50/70 p-4 rounded-r-xl border border-stone-200 border-l-4 border-l-amber-700',
          signatureGridClass: 'pt-6 grid grid-cols-2 gap-6 text-xs',
          signatureLeftClass: 'p-4 rounded-xl bg-stone-50 border border-stone-200',
          signatureRightClass: 'p-4 rounded-xl bg-stone-50 border border-stone-200 text-right',
        };
      default:
        return {
          docShellClass: 'bg-white rounded-2xl shadow-card max-w-5xl mx-auto p-8 sm:p-10 font-sans text-xs border border-stone-200',
          sectionHeaderClass: 'flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-800 text-white mb-4',
          sectionTitleRowClass: 'flex items-center gap-2',
          sectionDotClass: 'w-2.5 h-2.5 rounded-full bg-amber-400',
          sectionTitleClass: 'text-sm font-bold uppercase tracking-wider text-white',
          sectionSubtitleClass: 'text-xs font-semibold text-amber-300',
          tableBoxClass: 'overflow-x-auto border border-stone-200 rounded-xl mb-4',
          tableHeadClass: 'bg-stone-800 text-[10px] uppercase font-bold text-white tracking-wider',
          roomRowClass: 'bg-stone-100 font-bold text-stone-900 border-t-2 border-stone-300',
          groupRowClass: 'bg-amber-50 text-amber-950 font-bold border-t border-amber-200',
          subtotalBarClass: 'flex justify-between items-center py-2 px-4 bg-stone-800 text-white rounded-lg text-xs font-bold mb-4',
          subTableBoxClass: 'border border-stone-200 rounded-xl overflow-hidden mb-4',
          subTableTitleClass: 'bg-stone-700 px-4 py-2 font-bold text-white uppercase text-[10px] tracking-wider',
          summaryBannerClass: 'mb-8 p-5 rounded-2xl bg-stone-900 text-white',
          summaryAccentClass: 'text-amber-400',
          infoCardClass: 'p-4 rounded-xl bg-stone-50 border border-stone-200',
          termsCardClass: 'mb-10 text-[11px] text-stone-600 bg-stone-50/60 p-4 rounded-xl border border-stone-200',
          signatureGridClass: 'pt-8 border-t-2 border-stone-300 grid grid-cols-2 gap-8 text-xs',
          signatureLeftClass: '',
          signatureRightClass: 'text-right',
        };
    }
  });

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

  formatCurrency(val: number): string {
    return this.pricingService.formatCurrency(val);
  }

  workItemDescription(item: WoodworkLineItem): string {
    return getWoodworkItemDescription(item);
  }

  formatAddonSpec(line: AddonLineItem, billableSft = 0): string {
    return this.pricingService.formatAddonLineSpec(line, billableSft);
  }

  calcPreviewRoomTotalRft(room: { rftLength?: number; rftWidth?: number; rft: number; totalRft?: number; manualAdjustmentSft: number }): number {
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
      const safeNum = p?.quotationNumber ? p.quotationNumber.replace(/[^a-zA-Z0-9-]/g, '') : 'Quote';
      await this.exportService.downloadQuotationPDF('quotation-printable', `LA-ITALIYA-Quotation-${safeNum}`, 'landscape');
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
    scopeLines.push('- Modular Woodwork (with 100% BWP Marine ply & Hettich hinges)');
    if (p?.scopes?.accessories && this.hasSelectedAccessories()) scopeLines.push('- Kitchen Accessories');
    if (p?.scopes?.appliances && this.hasSelectedAppliances()) scopeLines.push('- Appliances');
    if (p?.scopes?.others && this.hasSelectedOthers()) scopeLines.push('- Others');
    const text = `Dear ${p?.client?.name || 'Customer'},\n\nGreetings from *${s.companyName}* (Hyderabad)!\n\nPlease find your interior design quotation:\n*Project:* ${p?.name}\n*Ref:* ${p?.quotationNumber}\n*Total Investment:* ${this.formatCurrency(grand)}\n*Total Savings:* ${this.formatCurrency(save)}\n\nScopes Covered:\n${scopeLines.join('\n')}\n\nContact us at ${s.companyPhone} or visit ${s.companyWebsite}.\n\nWarm regards,\n*LA ITALIYA*`;
    const target = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(target, '_blank');
  }

  shareEmail(): void {
    const p = this.project();
    const s = this.settings();
    const grand = this.combinedTotals().combinedGrandTotal;
    const email = p?.client?.email || '';
    const subject = `Interior Quotation - ${p?.name} (${p?.quotationNumber}) - LA ITALIYA`;
    const body = `Dear ${p?.client?.name || 'Valued Client'},\n\nPlease find the interior design quotation details for "${p?.name}".\n\nQuotation Ref: ${p?.quotationNumber}\nTotal Investment: ${this.formatCurrency(grand)}\nValidity: 30 days\n\nBank Details:\nBank: ${s.bankName}\nA/C No: ${s.accountNumber}\nIFSC: ${s.ifscCode}\n\nRegards,\nLA ITALIYA\nRoad No. 36, Jubilee Hills, Hyderabad\n${s.companyPhone} | ${s.companyWebsite}`;
    window.open(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  }
}
