import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { SettingsService } from '../../services/settings.service';
import { PricingService } from '../../services/pricing.service';
import { ExportService } from '../../services/export.service';
import { Project, Product, QualityTier, Addon, AddonLineItem } from '../../models';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';
import addonsData from '../../data/addons.json';

@Component({
  selector: 'app-preview-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  styles: [`
    @media print {
      body { background: white !important; font-size: 11px !important; }
      .no-print { display: none !important; }
      .print-page-break { page-break-after: always !important; }
      #quotation-printable { box-shadow: none !important; border: none !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; }
    }
  `],
  template: `
    <div class="px-4 py-6 min-h-screen" style="background:#f5f0e8">

      <!-- TOP ACTION BAR (No-print) -->
      <div class="no-print max-w-5xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl shadow-sm border border-stone-200">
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
          <div class="flex items-center gap-1 bg-stone-100 p-1 rounded-lg ml-2">
            <button (click)="previewFilter.set('ALL')"
                    [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                      (previewFilter() === 'ALL' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
              All Scopes
            </button>
            <button (click)="previewFilter.set('MODULAR')"
                    [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                      (previewFilter() === 'MODULAR' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
              Modular
            </button>
            @if (project()?.scopes?.falseCeiling) {
              <button (click)="previewFilter.set('CEILING')"
                      [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                        (previewFilter() === 'CEILING' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                Ceiling
              </button>
            }
            @if (project()?.scopes?.accessories) {
              <button (click)="previewFilter.set('ACCESSORIES')"
                      [class]="'px-2.5 py-1 text-xs font-bold rounded transition-colors ' +
                        (previewFilter() === 'ACCESSORIES' ? 'bg-amber-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')">
                Accessories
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

      <!-- QUOTATION DOCUMENT -->
      <div id="quotation-printable"
           class="bg-white rounded-2xl shadow-card max-w-5xl mx-auto p-8 sm:p-10 font-sans text-xs border border-stone-200">

        <!-- HEADER BLOCK: Company Info & Quotation Meta -->
        <div class="flex flex-col sm:flex-row justify-between items-start gap-6 mb-8 pb-6 border-b-2 border-stone-800">
          <!-- Company info & logo -->
          <div>
            <div class="flex items-center gap-3.5 mb-2.5">
              @if (settings().companyLogo) {
                <img [src]="settings().companyLogo" [alt]="settings().companyName" class="h-12 max-w-[140px] object-contain rounded-lg" />
              } @else {
                <div class="w-12 h-12 rounded-xl flex items-center justify-center font-serif text-white font-bold text-lg shadow-sm"
                     style="background: linear-gradient(135deg, #8c6a2e 0%, #5c4a1e 100%)">
                  LI
                </div>
              }
              <div>
                <p class="font-extrabold text-stone-900 text-xl tracking-wide leading-tight">{{ settings().companyName }}</p>
                <p class="text-xs text-amber-900 font-semibold tracking-wider uppercase">{{ settings().companyTagline }}</p>
              </div>
            </div>
            <p class="text-xs text-stone-600 leading-snug">{{ settings().companyAddress }}</p>
            <p class="text-xs text-stone-600 mt-0.5">Phone: {{ settings().companyPhone }} | Email: {{ settings().companyEmail }} | Web: {{ settings().companyWebsite }}</p>
            <p class="text-xs text-stone-900 font-bold mt-1">GSTIN: {{ settings().companyGST }}</p>
          </div>

          <!-- Quotation metadata badge -->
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

        <!-- CLIENT & PROPERTY BLOCK -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-50/90 rounded-xl p-4 border border-stone-200 mb-8">
          <div>
            <p class="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">CLIENT INFORMATION</p>
            <p class="font-bold text-stone-900 text-sm">{{ project()?.client?.name || 'Valued Client' }}</p>
            <p class="text-xs text-stone-600 mt-0.5">Phone: {{ project()?.client?.phone || '—' }}</p>
            <p class="text-xs text-stone-600">Email: {{ project()?.client?.email || '—' }}</p>
            <p class="text-xs text-stone-600 mt-0.5">Site: {{ project()?.client?.address || 'Hyderabad' }}</p>
          </div>
          <div class="sm:text-right">
            <p class="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">PROJECT DETAILS</p>
            <p class="font-bold text-stone-900 text-sm">{{ project()?.name }}</p>
            <p class="text-xs text-stone-600 mt-0.5">Configuration: {{ project()?.propertyType || '3 BHK Luxury Residence' }}</p>
            <p class="text-xs text-stone-600">Quality Spec: {{ project()?.tier || 'Premium' }} Quality Tier</p>
            <p class="text-xs text-stone-600">Design Studio: {{ project()?.client?.designerName || 'LA ITALIYA Hyderabad' }}</p>
          </div>
        </div>

        <!-- ============================================================== -->
        <!-- 1. MODULAR WOODWORK SECTION                                    -->
        <!-- ============================================================== -->
        @if (previewFilter() === 'ALL' || previewFilter() === 'MODULAR') {
          @if (woodworkScope()) {
            <div class="mb-10">
              <div class="flex items-center justify-between pb-2 border-b-2 border-stone-800 mb-3">
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-900"></span>
                  <h3 class="text-sm font-bold uppercase tracking-wider text-stone-900">Scope 1: Modular Woodwork Quotation</h3>
                </div>
                <span class="text-xs font-semibold text-stone-500">Dual Pricing: Standard vs. Discounted Quotation</span>
              </div>

              <!-- Main Modular Table -->
              <div class="overflow-x-auto border border-stone-200 rounded-xl mb-4">
                <table class="w-full text-left text-xs">
                  <thead class="bg-stone-100 text-[10px] uppercase font-bold text-stone-700 tracking-wider border-b border-stone-200">
                    <tr>
                      <th class="py-2.5 px-2.5 w-8">#</th>
                      <th class="py-2.5 px-3">Product Description</th>
                      <th class="py-2.5 px-2">Quality</th>
                      <th class="py-2.5 px-3">External Finish</th>
                      <th class="py-2.5 px-2 text-center w-14">Width (ft)</th>
                      <th class="py-2.5 px-2 text-center w-14">Height (ft)</th>
                      <th class="py-2.5 px-3 text-right w-24">Price (₹)</th>
                      <th class="py-2.5 px-3 text-right w-24 font-bold text-stone-900">Discount Price (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (room of woodworkScope()!.rooms; track room.id) {
                      <!-- Room header row -->
                      <tr class="bg-stone-50/90 font-bold text-stone-900 border-t border-stone-200">
                        <td colspan="6" class="py-2 px-3 text-stone-900 font-bold uppercase text-[11px] tracking-wider">
                          {{ room.name }}
                        </td>
                        <td class="py-2 px-3 text-right text-stone-500 font-semibold">{{ formatCurrency(room.subtotalStandard) }}</td>
                        <td class="py-2 px-3 text-right font-extrabold text-stone-900">{{ formatCurrency(room.subtotalDiscounted) }}</td>
                      </tr>

                      @for (group of room.groups; track group.id) {
                        <!-- Group title sub-row -->
                        <tr class="bg-amber-50/40 text-stone-700 font-semibold text-[11px]">
                          <td class="py-1 px-3"></td>
                          <td colspan="5" class="py-1 px-3 italic text-amber-950 font-bold">
                            ▪ {{ group.name }}
                          </td>
                          <td class="py-1 px-3 text-right text-stone-500 font-medium">{{ formatCurrency(group.subtotalStandard) }}</td>
                          <td class="py-1 px-3 text-right text-stone-800 font-bold">{{ formatCurrency(group.subtotalDiscounted) }}</td>
                        </tr>

                        @for (item of group.items; track item.id; let iIdx = $index) {
                          <tr class="hover:bg-stone-50/50">
                            <td class="py-2 px-2.5 text-stone-400 font-mono text-[10px]">{{ iIdx + 1 }}</td>
                            <td class="py-2 px-3 font-medium text-stone-800">
                              {{ item.product }}
                              @if (item.hinges && item.hingeBrand === 'Salice') {
                                <span class="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">Salice</span>
                              }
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
                    }
                  </tbody>
                </table>
              </div>

              <!-- Woodwork Subtotal Line -->
              <div class="flex justify-between items-center py-2 px-4 bg-stone-100 rounded-lg text-xs font-bold text-stone-900 mb-4">
                <span>WOODWORK BASE SUB-TOTAL:</span>
                <div class="space-x-6">
                  <span class="text-stone-500">Standard: {{ formatCurrency(woodworkScope()!.subtotalStandard) }}</span>
                  <span class="text-amber-950 text-sm">Discounted: {{ formatCurrency(woodworkScope()!.subtotalDiscounted) }}</span>
                </div>
              </div>

              <!-- Extras & Fixed Charges Table -->
              <div class="border border-stone-200 rounded-xl overflow-hidden mb-4">
                <div class="bg-stone-100 px-4 py-2 border-b border-stone-200 font-bold text-stone-800 uppercase text-[10px] tracking-wider">
                  Extras &amp; Fixed Installation Charges
                </div>
                <table class="w-full text-left text-xs">
                  <tbody class="divide-y divide-stone-100">
                    @for (line of modularAddonLines(); track line.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-4 text-stone-700">{{ idx + 1 }}. {{ line.label }}</td>
                        <td class="py-2 px-4 text-stone-500">{{ formatAddonSpec(line) }}</td>
                        <td class="py-2 px-4 text-right font-semibold text-stone-900">{{ formatCurrency(line.total) }}</td>
                      </tr>
                    }
                    <tr>
                      <td class="py-2 px-4 text-stone-700">Counter top, granite, dado tiles</td>
                      <td class="py-2 px-4 text-stone-400 italic">Client scope / Provided by civil contractor</td>
                      <td class="py-2 px-4 text-right text-stone-400">Client scope (₹0)</td>
                    </tr>
                    <tr class="bg-stone-50 font-bold">
                      <td colspan="2" class="py-2 px-4 text-stone-900">TOTAL EXTRAS &amp; CHARGES:</td>
                      <td class="py-2 px-4 text-right text-stone-900">{{ formatCurrency(woodworkScope()!.extrasTotal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Modular Totals Summary Block -->
              <div class="bg-stone-50 rounded-xl p-4 border border-stone-200 text-xs">
                <div class="space-y-1.5">
                  <div class="flex justify-between">
                    <span class="text-stone-600">Total (Woodwork Base + Extras):</span>
                    <div class="space-x-4">
                      <span class="text-stone-400 line-through">{{ formatCurrency(woodworkScope()!.totalStandard) }}</span>
                      <span class="font-bold text-stone-900">{{ formatCurrency(woodworkScope()!.totalDiscounted) }}</span>
                    </div>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-stone-600">GST ({{ woodworkScope()!.gstPercent }}%):</span>
                    <div class="space-x-4">
                      <span class="text-stone-400">{{ formatCurrency(woodworkScope()!.gstStandard) }}</span>
                      <span class="font-bold text-stone-900">{{ formatCurrency(woodworkScope()!.gstDiscounted) }}</span>
                    </div>
                  </div>
                  <div class="flex justify-between text-sm font-extrabold pt-2 border-t border-stone-300">
                    <span class="text-stone-900">MODULAR GRAND TOTAL:</span>
                    <div class="space-x-4">
                      <span class="text-stone-400 line-through text-xs font-semibold">{{ formatCurrency(woodworkScope()!.grandTotalStandard) }}</span>
                      <span class="text-amber-950 text-base font-extrabold">{{ formatCurrency(woodworkScope()!.grandTotalDiscounted) }}</span>
                    </div>
                  </div>
                  <div class="flex justify-between text-emerald-800 font-bold pt-1 text-[11px]">
                    <span>YOU SAVE ON MODULAR WORK:</span>
                    <span>{{ formatCurrency(woodworkScope()!.savingsTotal) }}</span>
                  </div>
                </div>
              </div>
            </div>
          }
        }

        <!-- ============================================================== -->
        <!-- 2. FALSE CEILING SECTION                                       -->
        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'CEILING') && project()?.scopes?.falseCeiling) {
          @if (falseCeilingScope()) {
            <div class="mb-10 print-page-break">
              <div class="flex items-center justify-between pb-2 border-b-2 border-stone-800 mb-3">
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-900"></span>
                  <h3 class="text-sm font-bold uppercase tracking-wider text-stone-900">Scope 2: False Ceiling Quotation</h3>
                </div>
                <span class="text-xs font-semibold text-stone-500">10% Wastage Rounded to 10 sft</span>
              </div>

              <!-- Ceiling Rooms Table -->
              <div class="overflow-x-auto border border-stone-200 rounded-xl mb-4">
                <table class="w-full text-left text-xs">
                  <thead class="bg-stone-100 text-[10px] uppercase font-bold text-stone-700 tracking-wider border-b border-stone-200">
                    <tr>
                      <th class="py-2.5 px-3 w-8">#</th>
                      <th class="py-2.5 px-3">Room Space</th>
                      <th class="py-2.5 px-2 text-center w-16">L (ft)</th>
                      <th class="py-2.5 px-2 text-center w-16">W (ft)</th>
                      <th class="py-2.5 px-2 text-center w-20">Gross (sft)</th>
                      <th class="py-2.5 px-2 text-center w-24">Billable (+10%)</th>
                      <th class="py-2.5 px-2 text-center w-16">RFT</th>
                      <th class="py-2.5 px-2 text-center w-20">Adj (sft)</th>
                      <th class="py-2.5 px-2 text-right w-20">Rate (₹)</th>
                      <th class="py-2.5 px-3 text-right w-24">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (r of falseCeilingScope()!.rooms; track r.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-3 text-stone-400 font-mono">{{ idx + 1 }}</td>
                        <td class="py-2 px-3 font-semibold text-stone-800">{{ r.roomName }}</td>
                        <td class="py-2 px-2 text-center text-stone-600">{{ r.length }}</td>
                        <td class="py-2 px-2 text-center text-stone-600">{{ r.width }}</td>
                        <td class="py-2 px-2 text-center text-stone-500 font-mono">{{ r.grossArea }}</td>
                        <td class="py-2 px-2 text-center font-bold text-stone-900 font-mono">{{ r.billableSft }}</td>
                        <td class="py-2 px-2 text-center text-stone-600">{{ r.rft || '-' }}</td>
                        <td class="py-2 px-2 text-center text-amber-900 font-medium">{{ r.manualAdjustmentSft !== 0 ? r.manualAdjustmentSft : '-' }}</td>
                        <td class="py-2 px-2 text-right text-stone-600">₹{{ r.rate }}</td>
                        <td class="py-2 px-3 text-right font-bold text-stone-900">{{ formatCurrency(r.total) }}</td>
                      </tr>
                    }
                    <tr class="bg-stone-50 font-bold border-t border-stone-200">
                      <td colspan="5" class="py-2 px-3 text-stone-900 uppercase text-[10px]">Room Ceilings Total:</td>
                      <td class="py-2 px-2 text-center font-mono text-stone-900">{{ falseCeilingScope()!.totalBillableSft }} sft</td>
                      <td colspan="3"></td>
                      <td class="py-2 px-3 text-right text-stone-900">{{ formatCurrency(falseCeilingScope()!.roomsTotal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Derived Technical Lines Table -->
              <div class="border border-stone-200 rounded-xl overflow-hidden mb-4">
                <table class="w-full text-left text-xs">
                  <tbody class="divide-y divide-stone-100">
                    @for (line of ceilingAddonLines(); track line.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-4 text-stone-700">{{ idx + 1 }}. {{ line.label }}</td>
                        <td class="py-2 px-4 text-stone-500">{{ formatAddonSpec(line, falseCeilingScope()!.totalBillableSft) }}</td>
                        <td class="py-2 px-4 text-right font-semibold text-stone-900">{{ formatCurrency(line.total) }}</td>
                      </tr>
                    }
                    <tr class="bg-stone-50 font-bold border-t border-stone-200">
                      <td colspan="2" class="py-2 px-4 text-stone-900">FALSE CEILING GRAND TOTAL:</td>
                      <td class="py-2 px-4 text-right text-stone-900 text-sm font-extrabold">{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          }
        }

        <!-- ============================================================== -->
        <!-- 3. ACCESSORIES SECTION                                         -->
        <!-- ============================================================== -->
        @if ((previewFilter() === 'ALL' || previewFilter() === 'ACCESSORIES') && project()?.scopes?.accessories && hasSelectedAccessories()) {
          @if (accessoryScope()) {
            <div class="mb-10">
              <div class="flex items-center justify-between pb-2 border-b-2 border-stone-800 mb-3">
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-900"></span>
                  <h3 class="text-sm font-bold uppercase tracking-wider text-stone-900">Scope 3: Modular Kitchen Accessories</h3>
                </div>
                <span class="text-xs font-semibold text-stone-500">Transferred into Modular Extras</span>
              </div>

              <div class="border border-stone-200 rounded-xl overflow-hidden mb-3">
                <table class="w-full text-left text-xs">
                  <thead class="bg-stone-100 text-[10px] uppercase font-bold text-stone-700 tracking-wider border-b border-stone-200">
                    <tr>
                      <th class="py-2.5 px-3 w-8">#</th>
                      <th class="py-2.5 px-4">Accessory Item</th>
                      <th class="py-2.5 px-4">Specification &amp; Description</th>
                      <th class="py-2.5 px-3 text-right w-24">Rate (₹)</th>
                      <th class="py-2.5 px-3 text-center w-20">Qty</th>
                      <th class="py-2.5 px-4 text-right w-28 font-bold text-stone-900">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-stone-100">
                    @for (acc of selectedAccessories(); track acc.id; let idx = $index) {
                      <tr>
                        <td class="py-2 px-3 text-stone-400 font-mono">{{ idx + 1 }}</td>
                        <td class="py-2 px-4 font-bold text-stone-900">{{ acc.name }}</td>
                        <td class="py-2 px-4 text-stone-600">{{ acc.description }}</td>
                        <td class="py-2 px-3 text-right text-stone-600">₹{{ acc.rate.toLocaleString('en-IN') }}</td>
                        <td class="py-2 px-3 text-center font-bold text-stone-900">{{ acc.quantity }}</td>
                        <td class="py-2 px-4 text-right font-extrabold text-stone-900">{{ formatCurrency(acc.total) }}</td>
                      </tr>
                    }
                    <tr class="bg-stone-50 font-bold border-t border-stone-200">
                      <td colspan="5" class="py-2 px-4 text-stone-900">ACCESSORIES TOTAL:</td>
                      <td class="py-2 px-4 text-right text-stone-900 font-extrabold text-sm">{{ formatCurrency(accessoryScope()!.total) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p class="text-[11px] text-stone-500 italic">
                * Note: Accessories total flows into the MODULAR WORK quotation as line item "Accessories".
              </p>
            </div>
          }
        }

        <!-- ============================================================== -->
        <!-- 4. CONSOLIDATED SCOPE BREAKDOWN & PAYMENT SCHEDULE             -->
        <!-- ============================================================== -->
        <div class="mb-8 p-5 rounded-2xl bg-stone-900 text-white">
          <div class="flex items-center justify-between pb-3 border-b border-stone-800 mb-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-amber-400">Total Project Scope Investment</h3>
            <span class="text-xs text-stone-400">Values inclusive of all extras &amp; 18% GST</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs mb-4">
            <div>
              <span class="text-stone-400">1. Modular Woodwork:</span>
              <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</p>
              <p class="text-[10px] text-stone-400 line-through">Std: {{ formatCurrency(woodworkScope()?.grandTotalStandard || 0) }}</p>
            </div>
            <div>
              <span class="text-stone-400">2. False Ceiling Work:</span>
              @if (project()?.scopes?.falseCeiling) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</p>
                <p class="text-[10px] text-stone-400">{{ falseCeilingScope()?.totalBillableSft }} sft coverage</p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Selected</p>
                <p class="text-[10px] text-stone-500">Excluded from quote</p>
              }
            </div>
            <div>
              <span class="text-stone-400">3. Kitchen Accessories:</span>
              @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                <p class="text-lg font-bold text-white mt-0.5">{{ formatCurrency(accessoryScope()?.total || 0) }}</p>
                <p class="text-[10px] text-emerald-400 font-medium">Included in Scope 1</p>
              } @else {
                <p class="text-lg font-bold text-stone-500 mt-0.5">Not Selected</p>
                <p class="text-[10px] text-stone-500">Excluded from quote</p>
              }
            </div>
          </div>

          <div class="pt-4 border-t border-stone-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <span class="text-stone-400 text-xs uppercase font-bold">Consolidated Contract Value:</span>
              <p class="text-2xl font-extrabold text-amber-400">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</p>
            </div>
            <div class="sm:text-right">
              <span class="inline-block px-3 py-1 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-300 font-bold text-xs">
                Total Savings: {{ formatCurrency(combinedTotals().savingsAmount) }}
              </span>
            </div>
          </div>
        </div>

        <!-- PAYMENT SCHEDULE TABLE -->
        <div class="mb-8 border border-stone-200 rounded-xl overflow-hidden">
          <div class="bg-stone-100 px-4 py-2.5 border-b border-stone-200 font-bold text-stone-800 uppercase text-[10px] tracking-wider">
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
              <tr class="bg-stone-50 font-bold border-t border-stone-200">
                <td colspan="2" class="py-2 px-4 text-stone-900 uppercase">TOTAL MILESTONE AMOUNT:</td>
                <td class="py-2 px-4 text-right text-stone-900 text-sm font-extrabold">{{ formatCurrency(paymentMilestoneTotal()) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- BANK DETAILS & T&C -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 text-xs">
          <!-- Bank Details -->
          <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
            <p class="font-bold text-stone-900 text-xs uppercase tracking-wider mb-2">NEFT / RTGS BANK TRANSFER DETAILS</p>
            <p class="text-stone-700"><strong>Bank Name:</strong> {{ settings().bankName || 'HDFC Bank' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>Account Name:</strong> {{ settings().companyName }}</p>
            <p class="text-stone-700 mt-0.5"><strong>Account Number:</strong> {{ settings().accountNumber || '50200012345678' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>IFSC Code:</strong> {{ settings().ifscCode || 'HDFC0001234' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>Branch:</strong> {{ settings().branch || 'Jubilee Hills, Hyderabad' }}</p>
            <p class="text-stone-700 mt-0.5"><strong>GSTIN:</strong> {{ settings().companyGST }}</p>
          </div>

          <!-- Material Spec Summary -->
          <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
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
        <div class="mb-10 text-[11px] text-stone-600 bg-stone-50/60 p-4 rounded-xl border border-stone-200">
          <p class="font-bold text-stone-900 uppercase tracking-wider text-xs mb-2">TERMS &amp; CONDITIONS</p>
          <ol class="space-y-1 list-decimal list-inside">
            @for (t of settings().termsAndConditions; track t) {
              <li>{{ t }}</li>
            }
          </ol>
        </div>

        <!-- SIGNATURES BLOCK -->
        <div class="pt-8 border-t-2 border-stone-300 grid grid-cols-2 gap-8 text-xs">
          <div>
            <div class="h-16 border-b border-dashed border-stone-400 mb-2"></div>
            <p class="font-bold text-stone-900">Customer Acceptance &amp; Sign-off</p>
            <p class="text-stone-500 text-[10px]">Name: {{ project()?.client?.name || 'Authorized Signatory' }}</p>
            <p class="text-stone-400 text-[10px]">Date:</p>
          </div>
          <div class="text-right">
            <div class="h-16 border-b border-dashed border-stone-400 mb-2"></div>
            <p class="font-bold text-stone-900">For LA ITALIYA (Hyderabad)</p>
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
  previewFilter = signal<'ALL' | 'MODULAR' | 'CEILING' | 'ACCESSORIES'>('ALL');

  statuses: Array<'Draft' | 'Sent' | 'Approved'> = ['Draft', 'Sent', 'Approved'];

  project = computed(() => this.projectService.getProject(this.projectId()));
  settings = computed(() => this.settingsService.settings());

  woodworkScope = computed(() => this.project()?.woodworkScope);
  falseCeilingScope = computed(() => this.project()?.falseCeilingScope);
  accessoryScope = computed(() => this.project()?.accessoryScope);
  selectedAccessories = computed(() => (this.accessoryScope()?.items || []).filter(i => (i.quantity || 0) > 0));
  hasSelectedAccessories = computed(() => this.selectedAccessories().length > 0);

  modularAddonLines = computed<AddonLineItem[]>(() => {
    const ww = this.woodworkScope();
    if (!ww) return [];
    const accTotal = this.project()?.scopes?.accessories ? (this.accessoryScope()?.total || 0) : 0;
    return ww.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(ww.extras, accTotal);
  });

  ceilingAddonLines = computed<AddonLineItem[]>(() => {
    const fc = this.falseCeilingScope();
    if (!fc) return [];
    return this.pricingService.getVisibleCeilingAddonLines(fc);
  });

  combinedTotals = computed(() => {
    const p = this.project();
    if (!p) {
      return {
        falseCeilingTotal: 0,
        woodworkStandardTotal: 0,
        woodworkDiscountedTotal: 0,
        accessoriesTotal: 0,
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

  formatAddonSpec(line: AddonLineItem, billableSft = 0): string {
    return this.pricingService.formatAddonLineSpec(line, billableSft);
  }

  setStatus(status: 'Draft' | 'Sent' | 'Approved'): void {
    this.projectService.updateProject(this.projectId(), { status });
  }

  setQuotationGst(gstPercent: number): void {
    const p = this.project();
    const ww = this.woodworkScope();
    if (!p || !ww) return;
    const accTotal = p.scopes?.accessories ? (this.accessoryScope()?.total || 0) : 0;
    const recalculated = this.pricingService.calcWoodworkScope({ ...ww, gstPercent }, accTotal);
    this.projectService.updateProject(p.id, { woodworkScope: recalculated });
  }

  async downloadPdf(): Promise<void> {
    this.isGeneratingPdf.set(true);
    try {
      const p = this.project();
      const safeNum = p?.quotationNumber ? p.quotationNumber.replace(/[^a-zA-Z0-9-]/g, '') : 'Quote';
      await this.exportService.downloadQuotationPDF('quotation-printable', `LA-ITALIYA-Quotation-${safeNum}`);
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
    const text = `Dear ${p?.client?.name || 'Customer'},\n\nGreetings from *${s.companyName}* (Hyderabad)!\n\nPlease find your interior design quotation:\n*Project:* ${p?.name}\n*Ref:* ${p?.quotationNumber}\n*Total Investment:* ${this.formatCurrency(grand)}\n*Total Savings:* ${this.formatCurrency(save)}\n\nScopes Covered:\n1. Modular Woodwork (with 100% BWP Marine ply & Hettich hinges)\n2. False Ceiling & Lighting\n3. Kitchen Accessories\n\nContact us at ${s.companyPhone} or visit ${s.companyWebsite}.\n\nWarm regards,\n*LA ITALIYA*`;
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
