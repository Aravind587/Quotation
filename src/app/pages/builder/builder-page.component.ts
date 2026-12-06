import { Component, ElementRef, NgZone, OnDestroy, OnInit, QueryList, ViewChildren, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { PricingService } from '../../services/pricing.service';
import { SettingsService } from '../../services/settings.service';
import { UiStateService } from '../../services/ui-state.service';
import {
  Project, Room, RoomItem, ProjectTier, Product, QualityTier, Addon, Category,
  WoodworkRoom, WoodworkUnitGroup, WoodworkLineItem, WoodworkExtras, WoodworkScope,
  FalseCeilingRoom, FalseCeilingScope, AccessoryItem, AccessoryScope, PaymentMilestone,
  AddonLineItem, HingeBrand
} from '../../models';
import { getRoomIcon } from '../../shared/room-category-map';
import {
  RATE_CARD, UNIT_GROUP_PRESETS, FALSE_CEILING_RATES,
  MODULAR_EXTRAS_DEFAULTS, STANDARD_PAYMENT_SCHEDULE, createDemoQuotation,
  createEmptyFalseCeilingScope, createEmptyAccessoryScope, createEmptyWoodworkExtras,
  UnitGroupPreset, QUALITY_TIERS, ResolvedFinishOption,
  CEILING_TIER_RATES, DECOR_FINISH_TIERS, HINGE_HARDWARE_RATES, WOODWORK_PRODUCT_SUGGESTIONS,
  isFrameAndShutterProduct, isSaliceRateEnding, getEffectiveHingeBrand,
  getProductFinishCategory, getFinishesForProductAndQuality, resolveTierRateForItem as resolveRateCardTierRate
} from '../../data/rateCard';

@Component({
  selector: 'app-builder-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  styles: [`
    .btn-gold {
      background: linear-gradient(135deg, #785a25 0%, #5c4a1e 100%);
      color: white;
    }
    .btn-gold:hover {
      background: linear-gradient(135deg, #8c6a2e 0%, #6e5924 100%);
    }
    .room-btn-active {
      background: #fdfbf7;
      border-left: 3px solid #785a25;
    }
    .scope-tab-active {
      background: #1c1917;
      color: white;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .scope-tab-inactive {
      color: #57534e;
    }
    .scope-tab-inactive:hover {
      background: #f5f5f4;
      color: #1c1917;
    }
    .builder-num-table input[type="number"]::-webkit-outer-spin-button,
    .builder-num-table input[type="number"]::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    .builder-num-table input[type="number"] {
      -moz-appearance: textfield;
      appearance: textfield;
    }
    .drag-row-source {
      outline: 2px solid #d97706;
      outline-offset: -2px;
      background: #fffbeb !important;
    }
    .drag-row-target {
      outline: 2px solid #b45309;
      outline-offset: -2px;
      background: #fef3c7 !important;
    }
    tr.drag-row-source > td {
      background: #fffbeb !important;
      box-shadow: inset 0 2px 0 #d97706, inset 0 -2px 0 #d97706;
    }
    tr.drag-row-target > td {
      background: #fef3c7 !important;
      box-shadow: inset 0 3px 0 #b45309, inset 0 -3px 0 #b45309;
    }
    tr.drag-row-target > td:first-child {
      box-shadow: inset 3px 0 0 #b45309, inset 0 3px 0 #b45309, inset 0 -3px 0 #b45309;
    }
    tr.drag-row-target > td:last-child {
      box-shadow: inset -3px 0 0 #b45309, inset 0 3px 0 #b45309, inset 0 -3px 0 #b45309;
    }
  `],
  template: `
    <div class="flex flex-col bg-stone-100" style="height:calc(100vh - 56px)">


      <!-- Reusable Row Reorder Handle & Controls Template -->
      <ng-template #rowReorderCell let-listKey="listKey" let-idx="idx" let-count="count" let-showIndex="showIndex" let-label="label">
        <div class="flex items-center gap-1 select-none">
          <button type="button"
                  (pointerdown)="startRowPointerDrag($event, listKey, idx, count, label)"
                  [disabled]="count <= 1"
                  class="touch-none cursor-grab active:cursor-grabbing text-stone-300 hover:text-amber-800 hover:bg-amber-100/70 disabled:opacity-20 disabled:cursor-default p-1 rounded-md transition-colors"
                  title="Drag to reorder">
            <app-icon name="GripVertical" [size]="13" />
          </button>
          @if (showIndex !== false) {
            <span class="text-stone-400 font-mono text-[11px] min-w-[14px] text-center">{{ idx + 1 }}</span>
          }
          <div class="flex flex-col -my-1">
            <button type="button" (click)="moveSectionRow(listKey, idx, idx - 1)" [disabled]="idx === 0"
                    class="text-stone-300 hover:text-stone-700 disabled:opacity-20 leading-none p-0 transition-colors"
                    title="Move up">
              <app-icon name="ChevronUp" [size]="11" />
            </button>
            <button type="button" (click)="moveSectionRow(listKey, idx, idx + 1)" [disabled]="idx === count - 1"
                    class="text-stone-300 hover:text-stone-700 disabled:opacity-20 leading-none p-0 transition-colors"
                    title="Move down">
              <app-icon name="ChevronDown" [size]="11" />
            </button>
          </div>
        </div>
      </ng-template>

      <!-- Reusable Add-on Section Table Template (used by Modular Section Add-ons & False Ceiling Technical Charges) -->
      <ng-template #addonLinesTable let-lines let-scopeKind="scopeKind" let-billableSft="billableSft">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs text-stone-700 builder-num-table">
            <thead class="bg-stone-100/60 text-[10px] uppercase font-bold text-stone-500 tracking-wider border-b border-stone-200">
              <tr>
                <th class="py-2.5 px-2.5 w-16">#</th>
                <th class="py-2.5 px-3 min-w-[230px]">Item</th>
                <th class="py-2.5 px-2 w-20">Qty</th>
                <th class="py-2.5 px-2 w-24">Length (ft)</th>
                @if (scopeKind === 'CEILING') {
                  <th class="py-2.5 px-2 w-24">Width (ft)</th>
                }
                <th class="py-2.5 px-2 w-24">RFT</th>
                <th class="py-2.5 px-2 w-32" title="Default lump-sum amount when Qty, Length and RFT are 0, or per-unit rate when entered">Default / Rate (₹)</th>
                <th class="py-2.5 px-3 w-28 text-right">Price (₹)</th>
                <th class="py-2.5 px-2 w-8"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-100">
              @for (line of lines; track line.id; let idx = $index) {
                <tr [attr.data-reorder-list]="scopeKind === 'CEILING' ? 'ceilingAddons' : 'woodworkAddons'"
                    [attr.data-reorder-idx]="idx"
                    [class]="getRowDragClass(scopeKind === 'CEILING' ? 'ceilingAddons' : 'woodworkAddons', idx, 'hover:bg-amber-50/30 transition-colors')">
                  <td class="py-2.5 px-2.5">
                    <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: scopeKind === 'CEILING' ? 'ceilingAddons' : 'woodworkAddons', idx: idx, count: lines.length, label: line.label }" />
                  </td>
                  <td class="py-2.5 px-3">
                    <div class="flex items-center gap-2">
                      <input type="text" [(ngModel)]="line.label" (blur)="onAddonLabelBlur(scopeKind)"
                             class="w-full text-xs font-semibold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-500 focus:outline-none" />
                      @if (line.kind === 'ww_profile_lights' || line.kind === 'ww_indirect_profile_lights') {
                        <select [ngModel]="line.thickness || ''"
                                (ngModelChange)="onAddonThicknessChange(scopeKind, line, $event)"
                                class="text-[11px] font-medium text-stone-700 bg-stone-50 border border-stone-200 rounded px-2 py-1 focus:ring-1 focus:ring-stone-400 shrink-0"
                                title="Select profile thickness / light type">
                          <option value="">Select Thickness...</option>
                          @for (opt of getProfileLightOptions(line.kind); track opt) {
                            <option [value]="opt">{{ opt }}</option>
                          }
                        </select>
                      }
                    </div>
                    @if (line.kind === 'fc_electrical_material' || line.kind === 'fc_painting') {
                      <span class="text-[10px] text-stone-400 block">Auto: {{ billableSft }} sft ceiling area (unless entered)</span>
                    } @else if (line.note) {
                      <span class="text-[10px] text-stone-400 block">{{ line.note }}</span>
                    }
                  </td>
                  <td class="py-2.5 px-2">
                    <input type="number" step="1" min="0" [(ngModel)]="line.qty" (ngModelChange)="onAddonLineChange(scopeKind, line)"
                           class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                  </td>
                  <td class="py-2.5 px-2">
                    <input type="number" step="0.5" min="0" [(ngModel)]="line.length" (ngModelChange)="onAddonLineChange(scopeKind, line)"
                           class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                  </td>
                  @if (scopeKind === 'CEILING') {
                    <td class="py-2.5 px-2">
                      <input type="number" step="0.5" min="0" [(ngModel)]="line.width" (ngModelChange)="onAddonLineChange(scopeKind, line)"
                             class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                    </td>
                  }
                  <td class="py-2.5 px-2">
                    <input type="number" step="0.5" min="0" [(ngModel)]="line.rft" (ngModelChange)="onAddonLineChange(scopeKind, line)"
                           class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                  </td>
                  <td class="py-2.5 px-2">
                    <input type="number" step="10" min="0" [(ngModel)]="line.rate" (ngModelChange)="onAddonLineChange(scopeKind, line)"
                           class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white font-semibold text-stone-700" />
                  </td>
                  <td class="py-2.5 px-3 text-right font-bold text-stone-900">
                    {{ formatCurrency(line.total) }}
                  </td>
                  <td class="py-2.5 px-2 text-right">
                    <button type="button" (click)="deleteAddonLine(scopeKind, idx)"
                            class="text-stone-300 hover:text-red-600 transition-colors"
                            title="Delete line">
                      <app-icon name="X" [size]="13" />
                    </button>
                  </td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr class="bg-stone-50/50 border-t border-stone-100">
                <td [attr.colspan]="scopeKind === 'CEILING' ? 9 : 8" class="p-2.5">
                  <button type="button" (click)="addAddonLine(scopeKind)"
                          class="w-full py-2 px-4 rounded-xl border border-dashed border-stone-300 bg-white hover:bg-amber-50/60 hover:border-amber-400 text-xs font-semibold text-stone-700 hover:text-amber-950 transition-colors flex items-center justify-center gap-1.5 shadow-xs">
                    <app-icon name="Plus" [size]="13" />
                    <span>Add Line</span>
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </ng-template>

      <!-- TOP SCOPE NAVIGATION BAR -->
      <div class="no-print bg-white border-b border-stone-200 px-3 lg:px-5 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 shrink-0 shadow-xs">
        <div class="flex items-center gap-1 p-1 bg-stone-100/90 rounded-xl overflow-x-auto max-w-full">
          <button (click)="setActiveScope('FALSE_CEILING')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'FALSE_CEILING' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="Grid" [size]="13" />
            <span>False Ceiling</span>
            @if (project()?.scopes?.falseCeiling) {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full"
                    [class]="activeScope() === 'FALSE_CEILING' ? 'bg-amber-400 text-stone-900 font-extrabold' : 'bg-stone-200 text-stone-600'">
                {{ falseCeilingScope()?.rooms?.length || 0 }} rooms
              </span>
            } @else {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-stone-200/80 text-stone-500">
                Not selected
              </span>
            }
          </button>

          <button (click)="setActiveScope('MODULAR')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'MODULAR' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="Layers" [size]="13" />
            <span>Modular Woodwork</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded-full"
                  [class]="activeScope() === 'MODULAR' ? 'bg-amber-400 text-stone-900 font-extrabold' : 'bg-stone-200 text-stone-600'">
              {{ woodworkScope()?.rooms?.length || 0 }} spaces
            </span>
          </button>

          <button (click)="setActiveScope('ACCESSORIES')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'ACCESSORIES' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="Package" [size]="13" />
            <span>Accessories</span>
            @if (project()?.scopes?.accessories || selectedAccessoryCount() > 0) {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full"
                    [class]="activeScope() === 'ACCESSORIES' ? 'bg-amber-400 text-stone-900 font-extrabold' : 'bg-stone-200 text-stone-600'">
                {{ selectedAccessoryCount() }} selected
              </span>
            } @else {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-stone-200/80 text-stone-500">
                Not selected
              </span>
            }
          </button>

          <button (click)="setActiveScope('SUMMARY')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'SUMMARY' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="FileText" [size]="13" />
            <span>Schedule &amp; Overview</span>
          </button>
        </div>

        <!-- Dual Pricing Highlight Badge & Actions -->
        <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
          @if (project(); as proj) {
            <div class="flex items-center gap-1 bg-white border border-stone-200 px-2 py-1 rounded-xl text-[11px] xl:text-xs shadow-xs whitespace-nowrap"
                 title="Default Quality Tier for finishes &amp; rates">
              <span class="text-stone-400 font-semibold">Quality:</span>
              <select [ngModel]="proj.tier || 'Standard'"
                      (ngModelChange)="onProjectTierChange($event)"
                      class="bg-transparent font-bold text-amber-950 focus:outline-none cursor-pointer">
                @for (t of qualityTiers(); track t) {
                  <option [value]="t">{{ t }}</option>
                }
              </select>
            </div>
          }

          <div class="hidden md:flex items-center gap-1.5 text-[11px] xl:text-xs bg-amber-50/90 border border-amber-200 px-2.5 py-1 rounded-xl whitespace-nowrap">
            <span class="text-stone-500 font-medium">Dual Price:</span>
            <span class="text-stone-500 line-through font-semibold">{{ formatCurrency(combinedTotals().combinedStandardTotal) }}</span>
            <span class="font-bold text-amber-950">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</span>
            <span class="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md">
              Save {{ formatCurrency(combinedTotals().savingsAmount) }}
            </span>
          </div>

          <button (click)="loadDemoData()"
                  class="text-[11px] xl:text-xs px-2.5 py-1.5 rounded-lg border border-amber-800/30 text-amber-900 bg-amber-50 hover:bg-amber-100 font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
                  title="Reset to exact LA ITALIYA demo numbers">
            <app-icon name="FileSpreadsheet" [size]="13" />
            <span>Reset Demo</span>
          </button>

          <button (click)="toggleSummaryDrawer()"
                  [class]="'text-[11px] xl:text-xs px-2.5 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ' +
                    (summaryDrawerOpen() ? 'bg-stone-900 text-white border-stone-900 shadow-xs' : 'border-stone-300 text-stone-700 bg-white hover:bg-stone-50')"
                  title="Preview Quotation Summary"
                  aria-label="Preview Quotation Summary">
            <app-icon name="Eye" [size]="13" />
            <span class="hidden sm:inline">Preview</span>
          </button>
        </div>
      </div>

      <!-- MAIN CONTENT BODY (Sidebar + Canvas) -->
      <div class="flex-1 flex overflow-hidden">

        <!-- ============================================================== -->
        <!-- SCOPE 1: MODULAR WOODWORK BUILDER                              -->
        <!-- ============================================================== -->
        @if (activeScope() === 'MODULAR') {
          <!-- LEFT SIDEBAR: Woodwork Rooms -->
          <aside class="w-56 2xl:w-64 flex-shrink-0 bg-white border-r border-stone-200 flex flex-col overflow-hidden shadow-xs">
            <div class="px-4 py-3.5 border-b border-stone-100 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-widest text-stone-400">Spaces / Rooms</span>
                <p class="text-xs font-bold text-stone-800">{{ project()?.name || 'Modular Scope' }}</p>
              </div>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                {{ woodworkScope()?.rooms?.length || 0 }}
              </span>
            </div>

            <div class="flex-1 overflow-y-auto p-2 space-y-1">
              @for (room of woodworkScope()?.rooms ?? []; track room.id) {
                <button
                  [class]="'w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between group ' +
                    (selectedWoodworkRoomId() === room.id ? 'room-btn-active shadow-sm font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900')"
                  (click)="selectWoodworkRoom(room.id)">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span [class]="'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ' +
                      (selectedWoodworkRoomId() === room.id ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-500 group-hover:text-stone-800')">
                      <app-icon [name]="getRoomIcon(room.name)" [size]="14" />
                    </span>
                    <div class="min-w-0">
                      <p class="text-xs font-semibold truncate">{{ room.name }}</p>
                      <p class="text-[10px] text-stone-400">{{ room.groups.length }} unit groups</p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <p class="text-[11px] font-bold text-stone-800">{{ formatCurrency(room.subtotalDiscounted) }}</p>
                    <p class="text-[9px] text-stone-400 line-through">{{ formatCurrency(room.subtotalStandard) }}</p>
                  </div>
                </button>
              }
            </div>

            <!-- Add Space button -->
            <div class="p-3 border-t border-stone-100 bg-stone-50/50">
              <button
                class="text-xs font-bold w-full py-2 px-3 rounded-xl border border-dashed border-stone-300 text-stone-700 hover:border-stone-400 hover:bg-white transition-all flex items-center justify-center gap-1.5 shadow-xs"
                (click)="addWoodworkRoom()">
                <app-icon name="Plus" [size]="13" />
                <span>Add Room / Space</span>
              </button>
            </div>
          </aside>

          <!-- CENTER CANVAS: Selected Room Units & Line Items -->
          <main #canvasScroll class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5" style="background:#FAF8F5">
            @if (selectedWoodworkRoom()) {
              <div class="max-w-[1380px] mx-auto space-y-5">

                <!-- Room Header -->
                <div class="bg-white rounded-2xl p-5 border border-stone-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-2xl bg-amber-50 text-amber-900 border border-amber-200/60 flex items-center justify-center shrink-0">
                      <app-icon [name]="getRoomIcon(selectedWoodworkRoom()!.name)" [size]="20" />
                    </div>
                    <div>
                      <div class="flex items-center gap-2">
                        <input type="text" [(ngModel)]="selectedWoodworkRoom()!.name" (blur)="onWoodworkChanged()"
                               class="text-xl font-bold text-stone-900 tracking-tight bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-500 focus:outline-none" />
                      </div>
                      <p class="text-xs text-stone-500 mt-0.5">
                        {{ selectedWoodworkRoom()!.groups.length }} unit groups · Investment:
                        <span class="font-bold text-stone-900">{{ formatCurrency(selectedWoodworkRoom()!.subtotalDiscounted) }}</span>
                        <span class="text-stone-400 line-through ml-1">{{ formatCurrency(selectedWoodworkRoom()!.subtotalStandard) }}</span>
                      </p>
                    </div>
                  </div>

                  <!-- Add Unit Group Presets Dropdown & Delete Room -->
                  <div class="flex items-center gap-2 flex-wrap">
                    <select (change)="onSelectUnitPreset($event)"
                            class="text-xs font-semibold px-3 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 shadow-xs focus:ring-1 focus:ring-stone-400">
                      <option value="">+ Add Preset Group...</option>
                      @for (p of unitPresets; track p.id) {
                        <option [value]="p.id">{{ p.name }} ({{ p.category }})</option>
                      }
                      <option value="custom">+ Blank Custom Group</option>
                    </select>

                    <button (click)="deleteSelectedWoodworkRoom()"
                            class="p-2 text-stone-400 hover:text-red-600 rounded-lg transition-colors"
                            title="Delete this room">
                      <app-icon name="Trash2" [size]="16" />
                    </button>
                  </div>
                </div>

                <!-- Quick-Add Units Toolbar -->
                <div class="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-xs">
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                      Quick-Add Architectural Units to {{ selectedWoodworkRoom()!.name }}
                    </span>
                    <span class="text-[11px] text-stone-400 hidden sm:inline">1-Click to add standard finishes &amp; dimensions</span>
                  </div>
                  <div class="flex items-center gap-1.5 flex-wrap">
                    @for (preset of unitPresets; track preset.id) {
                      <button (click)="applyUnitPreset(selectedWoodworkRoom()!, preset)"
                              class="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-950 text-xs font-semibold text-stone-700 transition-all flex items-center gap-1 shadow-xs">
                        <app-icon name="Plus" [size]="12" class="text-amber-700" />
                        <span>{{ preset.name }}</span>
                      </button>
                    }
                    <button (click)="openAddCustomGroupModal()"
                            class="px-2.5 py-1.5 rounded-xl border border-dashed border-stone-300 hover:border-stone-400 hover:bg-stone-50 text-xs font-semibold text-stone-600 transition-all flex items-center gap-1 shadow-xs">
                      <app-icon name="Plus" [size]="12" />
                      <span>+ Custom Unit</span>
                    </button>
                  </div>
                </div>

                <!-- Unit Groups List -->
                @for (group of selectedWoodworkRoom()!.groups; track group.id; let gIdx = $index) {
                  <div [attr.data-reorder-list]="'unitGroups'"
                       [attr.data-reorder-idx]="gIdx"
                       [class]="getRowDragClass('unitGroups', gIdx, 'bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden transition-all')">
                    <!-- Group Header -->
                    <div class="bg-stone-50/80 px-4 py-3 border-b border-stone-200 flex items-center justify-between gap-3">
                      <div class="flex items-center gap-2">
                        <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: 'unitGroups', idx: gIdx, count: selectedWoodworkRoom()!.groups.length, showIndex: false, label: group.name }" />
                        <span class="w-6 h-6 rounded-lg bg-stone-200 text-stone-700 flex items-center justify-center text-xs font-bold">{{ gIdx + 1 }}</span>
                        <input type="text" [(ngModel)]="group.name" (blur)="onWoodworkChanged()"
                               class="text-sm font-bold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-500 focus:outline-none" />
                        <span class="text-[11px] text-stone-400">({{ group.items.length }} items)</span>
                      </div>

                      <div class="flex flex-wrap items-center gap-3">
                        <div class="text-right text-xs">
                          <span class="font-bold text-stone-900">{{ formatCurrency(group.subtotalDiscounted) }}</span>
                          <span class="text-[11px] text-stone-400 line-through ml-1.5">{{ formatCurrency(group.subtotalStandard) }}</span>
                        </div>
                        <button (click)="deleteUnitGroup(gIdx)"
                                class="text-stone-400 hover:text-red-600 p-1 transition-colors"
                                title="Delete group">
                          <app-icon name="Trash2" [size]="14" />
                        </button>
                      </div>
                    </div>

                    <!-- Line Items Table -->
                    <div class="overflow-x-auto">
                      <table class="w-full min-w-[1000px] text-left text-xs text-stone-700 builder-num-table">
                        <thead class="bg-stone-100/60 text-[10px] uppercase font-bold text-stone-500 tracking-wider border-b border-stone-200">
                          <tr>
                            <th class="py-2.5 px-1.5 w-12">#</th>
                            <th class="py-2.5 px-2 min-w-[140px]">Product</th>
                            <th class="py-2.5 px-1.5 w-[96px] min-w-[94px]">Quality</th>
                            <th class="py-2.5 px-1.5 min-w-[132px] max-w-[175px]">Finish</th>
                            <th class="py-2.5 px-1 w-[62px] min-w-[62px] text-center">Width (ft)</th>
                            <th class="py-2.5 px-1 w-[62px] min-w-[62px] text-center">Height (ft)</th>
                            <th class="py-2.5 px-1.5 w-[72px] min-w-[70px] text-right">Area</th>
                            <th class="py-2.5 px-1 w-[74px] min-w-[70px] text-center" title="Hinges Applied (Hettich ₹120/sft · Salice ₹160/sft on Frame &amp; Shutters)">Hinges</th>
                            <th class="py-2.5 px-1 w-[74px] min-w-[72px] text-right">Std Rate</th>
                            <th class="py-2.5 px-1 w-[74px] min-w-[72px] text-right">Net Rate</th>
                            
                            <th class="py-2.5 px-2 w-[84px] min-w-[80px] text-right">Standard</th>
                            <th class="py-2.5 px-2 w-[88px] min-w-[84px] text-right">Discounted</th>
                            <th class="py-2.5 px-1.5 w-7 text-center"></th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-stone-100">
                          @for (item of group.items; track item.id; let iIdx = $index) {
                            <tr [attr.data-reorder-list]="'unit:' + group.id"
                                [attr.data-reorder-idx]="iIdx"
                                [class]="getRowDragClass('unit:' + group.id, iIdx, 'hover:bg-amber-50/30 transition-colors')">
                              <td class="py-2.5 px-1.5">
                                <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: 'unit:' + group.id, idx: iIdx, count: group.items.length, label: item.product }" />
                              </td>
                              <td class="py-2.5 px-2">
                                <input type="text" [(ngModel)]="item.product" list="wwProductSuggestions"
                                       (ngModelChange)="onItemProductChange(group, item)" (blur)="onWoodworkChanged()"
                                       class="w-full min-w-[120px] text-xs font-semibold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:outline-none" />
                                @if (item.remarks) {
                                  <span class="text-[10px] text-amber-700 block truncate">{{ item.remarks }}</span>
                                }
                              </td>
                              <td class="py-2.5 px-1.5">
                                <select [ngModel]="getItemQuality(item)"
                                        (ngModelChange)="onItemQualityChange(group, item, $event)"
                                        class="w-full min-w-[86px] text-xs font-semibold text-stone-700 bg-stone-50 border border-stone-200 rounded px-1.5 py-1 focus:ring-1 focus:ring-stone-400">
                                  @for (tier of qualityTiers(); track tier) {
                                    <option [value]="tier">{{ tier }}</option>
                                  }
                                </select>
                              </td>
                              <td class="py-2.5 px-1.5">
                                <select [ngModel]="item.finish"
                                        (ngModelChange)="onItemFinishChange(group, item, $event)"
                                        class="w-full min-w-[120px] text-xs font-medium text-stone-700 bg-stone-50 border border-stone-200 rounded px-1.5 py-1 focus:ring-1 focus:ring-stone-400">
                                  @if (!isKnownFinishForItem(item)) {
                                    <option [value]="item.finish">{{ item.finish }}</option>
                                  }
                                  @for (opt of getFinishOptionsForItem(item); track opt.finish) {
                                    <option [value]="opt.finish">{{ opt.finish }} (₹{{ opt.rate | number:'1.0-0' }})</option>
                                  }
                                </select>
                              </td>
                              <td class="py-2.5 px-1">
                                <input type="number" step="0.1" min="0" [(ngModel)]="item.width" (ngModelChange)="onLineItemDimensionChange(item)"
                                       class="w-full min-w-[52px] text-xs px-1.5 py-1 text-center tabular-nums rounded border border-stone-200 bg-white focus:border-stone-400 focus:outline-none" />
                              </td>
                              <td class="py-2.5 px-1">
                                <input type="number" step="0.1" min="0" [(ngModel)]="item.height" (ngModelChange)="onLineItemDimensionChange(item)"
                                       class="w-full min-w-[52px] text-xs px-1.5 py-1 text-center tabular-nums rounded border border-stone-200 bg-white focus:border-stone-400 focus:outline-none" />
                              </td>
                              <td class="py-2.5 px-1.5 font-mono text-stone-600 text-xs font-medium text-right tabular-nums whitespace-nowrap">
                                {{ item.area | number:'1.2-2' }} <span class="text-[10px] text-stone-400">{{ item.unitType || 'sft' }}</span>
                              </td>
                              <td class="py-2.5 px-1 text-center">
                                <div class="flex flex-col items-center gap-1">
                                  <input type="checkbox" [(ngModel)]="item.hinges" (change)="onWoodworkChanged()"
                                         class="rounded text-amber-900 focus:ring-amber-800 cursor-pointer"
                                         [title]="isFrameAndShutter(item.product) ? 'Apply hinges (Hettich ₹120/sft or Salice ₹160/sft)' : 'Toggle Hettich hinges application'" />
                                  @if (isFrameAndShutter(item.product)) {
                                    <select [ngModel]="getEffectiveHingeBrandForItem(item)"
                                            (ngModelChange)="onItemHingeBrandChange(group, item, $event)"
                                            class="w-[68px] text-[10px] font-bold text-amber-950 bg-amber-50 border border-amber-300 rounded px-1 py-0.5 focus:ring-1 focus:ring-amber-500"
                                            title="Hardware brand: Hettich (₹120/sft) or Salice (-₹40 rate, ₹160/sft)">
                                      <option value="Hettich">Hettich</option>
                                      <option value="Salice">Salice</option>
                                    </select>
                                  }
                                </div>
                              </td>
                              <td class="py-2.5 px-1">
                                <input type="number" min="0" [(ngModel)]="item.baseRate" (ngModelChange)="onLineItemRateChange(group, item)"
                                       class="w-full min-w-[62px] text-xs px-1.5 py-1 text-right tabular-nums rounded border border-stone-200 bg-white text-stone-600 focus:border-stone-400 focus:outline-none" />
                              </td>
                              <td class="py-2.5 px-1">
                                <input type="number" min="0" [(ngModel)]="item.netRate" (ngModelChange)="onLineItemNetRateChange(item)"
                                       class="w-full min-w-[62px] text-xs px-1.5 py-1 text-right tabular-nums rounded border border-stone-200 bg-white font-bold text-stone-900 focus:border-stone-400 focus:outline-none" />
                              </td>
                              <td class="py-2.5 px-2 text-right text-stone-400 font-medium tabular-nums whitespace-nowrap">
                                {{ formatCurrency(item.standardPrice) }}
                              </td>
                              <td class="py-2.5 px-2 text-right font-bold text-stone-900 tabular-nums whitespace-nowrap">
                                {{ formatCurrency(item.discountedPrice) }}
                              </td>
                              <td class="py-2.5 px-1.5 text-center">
                                <button (click)="deleteLineItem(group, iIdx)"
                                        class="text-stone-300 hover:text-red-600 transition-colors">
                                  <app-icon name="X" [size]="13" />
                                </button>
                              </td>
                            </tr>
                          }
                        </tbody>
                        <tfoot>
                          <tr class="bg-stone-50/50 border-t border-stone-100">
                            <td colspan="13" class="p-2.5">
                              <button (click)="addLineItemToGroup(group)"
                                      class="w-full py-2 px-4 rounded-xl border border-dashed border-stone-300 bg-white hover:bg-amber-50/60 hover:border-amber-400 text-xs font-semibold text-stone-700 hover:text-amber-950 transition-colors flex items-center justify-center gap-1.5 shadow-xs">
                                <app-icon name="Plus" [size]="13" />
                                <span>Add Line</span>
                              </button>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                }

                @if (selectedWoodworkRoom()!.groups.length === 0) {
                  <div class="bg-white rounded-2xl p-8 border border-stone-200/90 text-center">
                    <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-900 border border-amber-200 flex items-center justify-center mx-auto mb-3">
                      <app-icon name="Layers" [size]="22" />
                    </div>
                    <p class="text-stone-800 font-bold text-base mb-1">No unit groups added in {{ selectedWoodworkRoom()!.name }}</p>
                    <p class="text-xs text-stone-500 mb-5 max-w-md mx-auto">
                      Click any of the quick-add buttons above or pick one of these popular architectural units to pre-load all specifications:
                    </p>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
                      <button (click)="addPresetByName('TV Unit')"
                              class="p-3.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-left transition-all group">
                        <span class="block text-xs font-bold text-stone-800 group-hover:text-amber-950">📺 TV Unit</span>
                        <span class="text-[10px] text-stone-400 mt-0.5 block">Base, Drawers, Louvers</span>
                      </button>
                      <button (click)="addPresetByName('Openable Wardrobe')"
                              class="p-3.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-left transition-all group">
                        <span class="block text-xs font-bold text-stone-800 group-hover:text-amber-950">🚪 Wardrobe</span>
                        <span class="text-[10px] text-stone-400 mt-0.5 block">Shutters, Loft, Drawers</span>
                      </button>
                      <button (click)="addPresetByName('Kitchen Elevation B')"
                              class="p-3.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-left transition-all group">
                        <span class="block text-xs font-bold text-stone-800 group-hover:text-amber-950">🍳 Kitchen</span>
                        <span class="text-[10px] text-stone-400 mt-0.5 block">Base, Wall, Tall Unit</span>
                      </button>
                      <button (click)="openAddCustomGroupModal()"
                              class="p-3.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-left transition-all group">
                        <span class="block text-xs font-bold text-stone-800 group-hover:text-amber-950">✨ Custom Unit</span>
                        <span class="text-[10px] text-stone-400 mt-0.5 block">Blank with base item</span>
                      </button>
                    </div>
                  </div>
                }

                <!-- EXTRAS & CHARGES SECTION -->
                <div class="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
                  <div class="bg-stone-50/80 px-5 py-3.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Section Add-ons</span>
                      <h3 class="text-sm font-bold text-stone-900">Modular Woodwork Extras &amp; Fixed Charges</h3>
                      <p class="text-xs text-stone-500 mt-0.5">
                        Price = Entered Qty / Length / RFT × Rate · Uses Default Amount when no Qty, Length, or RFT is entered
                      </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      @if ((woodworkScope()?.extrasTotal || 0) === 0) {
                        <button (click)="applyStandardWoodworkExtras()"
                                class="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-800/30 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-colors">
                          + Load Standard Extras
                        </button>
                      }
                      <span class="text-xs font-bold px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-stone-700">
                        Total Extras: {{ formatCurrency(woodworkScope()?.extrasTotal || 0) }}
                      </span>
                    </div>
                  </div>

              <ng-container *ngTemplateOutlet="addonLinesTable; context: { $implicit: woodworkScope()?.extras?.addonLines ?? [], scopeKind: 'WOODWORK', billableSft: 0 }" />
                </div>

                <datalist id="wwProductSuggestions">
                  @for (pName of productSuggestions; track pName) {
                    <option [value]="pName"></option>
                  }
                </datalist>

              </div>
            } @else {
              <div class="max-w-md mx-auto my-16 text-center bg-white p-8 rounded-2xl border border-stone-200/90 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-amber-50 text-amber-900 border border-amber-200 flex items-center justify-center mx-auto mb-3">
                  <app-icon name="Layers" [size]="24" />
                </div>
                <h3 class="text-base font-bold text-stone-900 mb-1">No Space Selected</h3>
                <p class="text-xs text-stone-500 mb-4">Select a room from the left sidebar or add a new space to start configuring woodwork units.</p>
                <button (click)="openAddRoomModal()"
                        class="px-4 py-2 rounded-xl text-xs font-bold text-white btn-gold inline-flex items-center gap-1.5 shadow-xs">
                  <app-icon name="Plus" [size]="13" />
                  <span>Add Room / Space</span>
                </button>
              </div>
            }
          </main>
        }

        <!-- ============================================================== -->
        <!-- SCOPE 2: FALSE CEILING BUILDER                                 -->
        <!-- ============================================================== -->
        @if (activeScope() === 'FALSE_CEILING') {
          <main #canvasScroll class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5" style="background:#FAF8F5">
            <div class="max-w-[1380px] mx-auto space-y-5">

              <!-- Ceiling Scope Header -->
              <div class="bg-white rounded-2xl p-5 border border-stone-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Scope 2 of 3</span>
                    <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">10% Wastage Auto-Calc</span>
                    <div class="flex items-center gap-1 bg-white border border-stone-200 px-2 py-0.5 rounded-full text-[11px]">
                      <span class="text-stone-500 font-semibold">Quality:</span>
                      <select [ngModel]="falseCeilingScope()?.quality || project()?.tier || 'Standard'"
                              (ngModelChange)="onCeilingQualityChange($event)"
                              class="bg-transparent font-bold text-amber-950 focus:outline-none cursor-pointer">
                        @for (t of qualityTiers(); track t) {
                          <option [value]="t">{{ t }}</option>
                        }
                      </select>
                    </div>
                    <button (click)="toggleFalseCeilingScope()"
                            [class]="'text-[11px] px-2.5 py-0.5 rounded-full font-bold border transition-colors ' +
                              (project()?.scopes?.falseCeiling
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-stone-100 text-stone-600 border-stone-300 hover:bg-stone-200')">
                      {{ project()?.scopes?.falseCeiling ? '✓ Included in Quote' : 'Not Selected (Click to Enable)' }}
                    </button>
                  </div>
                  <h2 class="text-xl font-bold text-stone-900 tracking-tight">False Ceiling &amp; Cove Work</h2>
                </div>

                <div class="flex items-center gap-3">
                  <div class="text-right">
                    <span class="text-xs text-stone-500 block">Ceiling Total</span>
                    <span class="text-lg font-extrabold text-stone-900">
                      {{ project()?.scopes?.falseCeiling ? formatCurrency(falseCeilingScope()?.grandTotal || 0) : 'Not Selected' }}
                    </span>
                  </div>
                  <button (click)="openAddCeilingModal()"
                          class="px-4 py-2 rounded-xl text-xs font-bold text-white btn-gold flex items-center gap-1.5 shadow-xs">
                    <app-icon name="Plus" [size]="14" />
                    <span>Add Room</span>
                  </button>
                </div>
              </div>

              @if (!project()?.scopes?.falseCeiling && (falseCeilingScope()?.rooms?.length || 0) === 0) {
                <div class="bg-white rounded-2xl p-8 border border-dashed border-stone-300 text-center">
                  <div class="w-12 h-12 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto mb-3">
                    <app-icon name="Grid" [size]="22" />
                  </div>
                  <h3 class="text-sm font-bold text-stone-900">False Ceiling is Not Selected for This Project</h3>
                  <p class="text-xs text-stone-500 mt-1 mb-4 max-w-md mx-auto">
                    New quotations start without False Ceiling so totals reflect modular woodwork only. Click "+ Add Room" above or enable False Ceiling below if your client wants ceiling work.
                  </p>
                  <button (click)="enableFalseCeilingScope()"
                          class="px-4 py-2 rounded-xl text-xs font-bold text-white btn-gold inline-flex items-center gap-1.5 shadow-xs">
                    <app-icon name="Plus" [size]="13" />
                    <span>Enable &amp; Add First Ceiling Room</span>
                  </button>
                </div>
              }

              <!-- Ceiling Rooms Table -->
              <div class="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
                <div class="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
                  <h3 class="text-xs font-bold uppercase tracking-wider text-stone-700">Room-wise Ceiling Dimensions</h3>
                  <span class="text-xs font-semibold text-stone-500">
                    Total Billable Sft: <strong class="text-stone-900">{{ falseCeilingScope()?.totalBillableSft }} sft</strong>
                  </span>
                </div>

                <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs text-stone-700">
                    <thead class="bg-stone-100/70 text-[10px] uppercase font-bold text-stone-500 tracking-wider border-b border-stone-200">
                      <tr>
                        <th class="py-2.5 px-2.5 w-16">#</th>
                        <th class="py-2.5 px-3 min-w-[140px]">Room Name</th>
                        <th class="py-2.5 px-2 w-16">L (ft)</th>
                        <th class="py-2.5 px-2 w-16">W (ft)</th>
                        <th class="py-2.5 px-2 w-20">Gross (sft)</th>
                        <th class="py-2.5 px-2 w-24">Billable (+10%)</th>
                        <th class="py-2.5 px-2 w-18" title="Length (ft) for RFT perimeter calculation (2 × (L + W))">RFT L (ft)</th>
                        <th class="py-2.5 px-2 w-18" title="Width (ft) for RFT perimeter calculation (2 × (L + W))">RFT W (ft)</th>
                        <th class="py-2.5 px-2 w-24">RFT</th>
                        <th class="py-2.5 px-2 w-20">Adj (+/- sft)</th>
                        <th class="py-2.5 px-2 w-20">Rate (₹)</th>
                        <th class="py-2.5 px-3 w-24 text-right">Amount (₹)</th>
                        <th class="py-2.5 px-2 w-8"></th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-stone-100">
                      @for (room of falseCeilingScope()?.rooms ?? []; track room.id; let idx = $index) {
                        <tr [attr.data-reorder-list]="'ceilingRooms'"
                            [attr.data-reorder-idx]="idx"
                            [class]="getRowDragClass('ceilingRooms', idx, 'hover:bg-amber-50/30 transition-colors')">
                          <td class="py-2.5 px-2.5">
                            <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: 'ceilingRooms', idx: idx, count: falseCeilingScope()!.rooms.length, label: room.roomName }" />
                          </td>
                          <td class="py-2.5 px-3">
                            <input type="text" [(ngModel)]="room.roomName" (blur)="onFalseCeilingChanged()"
                                   class="w-full text-xs font-semibold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:outline-none" />
                            @if (room.manualAdjustmentSft !== 0 || room.adjustmentReason) {
                              <input type="text" [(ngModel)]="room.adjustmentReason" (blur)="onFalseCeilingChanged()"
                                     placeholder="Reason for adjustment..."
                                     class="w-full text-[10px] text-amber-800 bg-amber-50/70 rounded px-1.5 py-0.5 mt-1 border border-amber-200/80 focus:outline-none" />
                            }
                          </td>
                          <td class="py-2.5 px-2">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.length" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full text-xs px-2 py-1 rounded border border-stone-200 bg-white" />
                          </td>
                          <td class="py-2.5 px-2">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.width" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full text-xs px-2 py-1 rounded border border-stone-200 bg-white" />
                          </td>
                          <td class="py-2.5 px-2 font-mono text-stone-500">
                            {{ room.grossArea }}
                          </td>
                          <td class="py-2.5 px-2 font-mono font-bold text-stone-900">
                            {{ room.billableSft }}
                          </td>
                          <td class="py-2.5 px-2">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.rftLength" (ngModelChange)="onCeilingRftDimensionChange(room)"
                                   placeholder="0"
                                   class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                          </td>
                          <td class="py-2.5 px-2">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.rftWidth" (ngModelChange)="onCeilingRftDimensionChange(room)"
                                   placeholder="0"
                                   class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                          </td>
                          <td class="py-2.5 px-2">
                            <div class="flex items-center gap-1">
                              <input type="number" min="0" [(ngModel)]="room.rft" (ngModelChange)="onCeilingDimensionChange(room)"
                                     class="w-full text-xs px-2 py-1 rounded border border-stone-200 bg-white" />
                              <button (click)="fillCeilingPerimeterRft(room)"
                                      class="text-[9px] font-bold px-1.5 py-1 rounded bg-stone-100 hover:bg-amber-100 text-stone-600 hover:text-amber-900 shrink-0"
                                      title="Fill room perimeter 2×(L+W) into RFT">
                                Peri
                              </button>
                            </div>
                          </td>
                          <td class="py-2.5 px-2">
                            <input type="number" step="1" [(ngModel)]="room.manualAdjustmentSft" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full text-xs px-2 py-1 rounded border border-stone-200 bg-white text-amber-900"
                                   placeholder="0" title="Adjustment (+/- sft) with reason" />
                          </td>
                          <td class="py-2.5 px-2">
                            <input type="number" min="0" [(ngModel)]="room.rate" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full text-xs px-2 py-1 rounded border border-stone-200 bg-white" />
                          </td>
                          <td class="py-2.5 px-3 text-right font-bold text-stone-900">
                            {{ formatCurrency(room.total) }}
                          </td>
                          <td class="py-2.5 px-2 text-right">
                            <button (click)="deleteFalseCeilingRoom(idx)" class="text-stone-300 hover:text-red-600 transition-colors">
                              <app-icon name="X" [size]="13" />
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Derived & Lump Charges Breakdown -->
              <div class="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
                <div class="bg-stone-50/80 px-5 py-3.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Section Add-ons</span>
                    <h3 class="text-sm font-bold text-stone-900">Derived Technical Charges &amp; Electrical Schedule</h3>
                    <p class="text-xs text-stone-500 mt-0.5">
                      Price = Length × Width × Rate (when both L &amp; W entered), else Entered Qty / Length / Width / RFT × Rate, else Default Amount ({{ falseCeilingScope()?.totalBillableSft || 0 }} sft ceiling area)
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    @if ((falseCeilingScope()?.electricianCharges || 0) === 0 && (falseCeilingScope()?.floorProtection || 0) === 0) {
                      <button (click)="applyStandardCeilingCharges()"
                              class="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-800/30 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-colors">
                        + Load Standard Technical Charges
                      </button>
                    }
                    <div class="flex items-center gap-1.5 bg-white border border-stone-200 px-2.5 py-1 rounded-lg text-[11px]">
                      <span class="text-stone-500 font-semibold">Ceiling GST:</span>
                      <select [(ngModel)]="falseCeilingScope()!.gstPercent" (ngModelChange)="onFalseCeilingChanged()"
                              class="bg-transparent font-bold text-stone-800 focus:outline-none">
                        <option [ngValue]="0">0% Exempt</option>
                        <option [ngValue]="18">18% GST</option>
                      </select>
                    </div>
                  </div>
                </div>

                <ng-container *ngTemplateOutlet="addonLinesTable; context: { $implicit: falseCeilingScope()?.addonLines ?? [], scopeKind: 'CEILING', billableSft: falseCeilingScope()?.totalBillableSft || 0 }" />
              </div>

            </div>
          </main>
        }

        <!-- ============================================================== -->
        <!-- SCOPE 3: ACCESSORIES BUILDER                                   -->
        <!-- ============================================================== -->
        @if (activeScope() === 'ACCESSORIES') {
          <main #canvasScroll class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5" style="background:#FAF8F5">
            <div class="max-w-[1380px] mx-auto space-y-5">

              <!-- Accessories Header -->
              <div class="bg-white rounded-2xl p-5 border border-stone-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Scope 3 of 3</span>
                    <span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold">Auto-flows into Woodwork</span>
                    <button (click)="toggleAccessoriesScope()"
                            [class]="'text-[11px] px-2.5 py-0.5 rounded-full font-bold border transition-colors ' +
                              (project()?.scopes?.accessories
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-stone-100 text-stone-600 border-stone-300 hover:bg-stone-200')">
                      {{ project()?.scopes?.accessories ? '✓ Included (' + selectedAccessoryCount() + ' selected)' : 'Not Selected (₹0)' }}
                    </button>
                  </div>
                  <h2 class="text-xl font-bold text-stone-900 tracking-tight">Kitchen Modular Hardware &amp; Accessories</h2>
                  <p class="text-xs text-stone-500 mt-0.5">
                    Select pullouts, tandems, cutlery trays, and appliance shutters. Set quantity above 0 to include in your Modular quotation.
                  </p>
                </div>

                <div class="flex items-center gap-3">
                  <div class="text-right">
                    <span class="text-xs text-stone-500 block">Accessories Total</span>
                    <span class="text-xl font-extrabold text-stone-900">
                      {{ project()?.scopes?.accessories ? formatCurrency(accessoryScope()?.total || 0) : '₹0' }}
                    </span>
                  </div>
                  @if (selectedAccessoryCount() > 0) {
                    <button (click)="clearAllAccessories()"
                            class="px-3 py-2 rounded-xl text-xs font-semibold border border-stone-300 text-stone-600 bg-white hover:bg-stone-50 transition-colors">
                      Clear ({{ selectedAccessoryCount() }})
                    </button>
                  }
                  <button (click)="openAddAccessoryModal()"
                          class="px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-800/30 text-amber-900 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 transition-colors shadow-xs">
                    <app-icon name="Plus" [size]="13" />
                    <span>Add Item</span>
                  </button>
                </div>
              </div>

              <!-- Accessories Grid -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                @for (item of accessoryScope()?.items ?? []; track item.id; let idx = $index) {
                  <div [attr.data-reorder-list]="'accessories'"
                       [attr.data-reorder-idx]="idx"
                       [class]="getRowDragClass('accessories', idx, 'bg-white rounded-2xl p-5 border shadow-xs flex items-center justify-between gap-4 transition-all ' +
                         (item.quantity > 0 ? 'border-amber-400 ring-1 ring-amber-200/70' : 'border-stone-200/90'))">
                    <div class="flex items-center gap-3 min-w-0">
                      <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: 'accessories', idx: idx, count: accessoryScope()!.items.length, showIndex: false, label: item.name }" />
                      <div [class]="'w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm border shrink-0 ' +
                        (item.quantity > 0 ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-amber-50 text-amber-900 border-amber-200/60')">
                        <app-icon name="Package" [size]="20" />
                      </div>
                      <div class="min-w-0">
                        <h4 class="font-bold text-stone-900 text-sm truncate">{{ item.name }}</h4>
                        <p class="text-xs text-stone-500 mt-0.5 leading-snug">{{ item.description }}</p>
                        <p class="text-xs font-bold text-amber-900 mt-1">₹{{ item.rate.toLocaleString('en-IN') }} / unit</p>
                      </div>
                    </div>

                    <!-- Quantity Stepper & Delete -->
                    <div class="text-right shrink-0">
                      <div class="flex items-center justify-end gap-1.5">
                        <div class="flex items-center border border-stone-300 rounded-xl overflow-hidden bg-white shadow-xs">
                          <button (click)="decrementAccessory(item)" class="px-2.5 py-1 text-stone-600 hover:bg-stone-100 text-sm font-bold">-</button>
                          <input type="number" min="0" [(ngModel)]="item.quantity" (ngModelChange)="onAccessoryChanged()"
                                 class="w-12 text-center text-xs font-bold border-x border-stone-200 py-1 focus:outline-none" />
                          <button (click)="incrementAccessory(item)" class="px-2.5 py-1 text-stone-600 hover:bg-stone-100 text-sm font-bold">+</button>
                        </div>
                        <button (click)="deleteAccessoryItem(idx)"
                                class="text-stone-300 hover:text-red-600 p-1 transition-colors"
                                title="Remove accessory from list">
                          <app-icon name="X" [size]="13" />
                        </button>
                      </div>
                      <p class="text-xs font-extrabold text-stone-900 mt-2">{{ formatCurrency(item.total) }}</p>
                    </div>
                  </div>
                }
              </div>

            </div>
          </main>
        }

        <!-- ============================================================== -->
        <!-- SCOPE 4: PAYMENT SCHEDULE & CONSOLIDATED SUMMARY               -->
        <!-- ============================================================== -->
        @if (activeScope() === 'SUMMARY') {
          <main #canvasScroll class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5" style="background:#FAF8F5">
            <div class="max-w-6xl mx-auto space-y-5">

              <!-- Executive Summary Card -->
              <div class="bg-white rounded-2xl p-6 border border-stone-200/90 shadow-xs">
                <div class="flex items-center justify-between pb-4 border-b border-stone-200 mb-5">
                  <div>
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Consolidated Executive Overview</span>
                    <h2 class="text-xl font-bold text-stone-900">LA ITALIYA Quotation Summary</h2>
                    <p class="text-xs text-stone-500 mt-0.5">{{ project()?.name }} · Ref: {{ project()?.quotationNumber }}</p>
                  </div>
                  <button (click)="goToPreview()" class="px-4 py-2 rounded-xl text-xs font-bold text-white btn-gold shadow-xs">
                    View Printable BoQ →
                  </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <!-- Modular Scope Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 1</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Modular Woodwork</h4>
                    <div class="space-y-1 text-xs">
                      <div class="flex justify-between text-stone-500">
                        <span>Standard:</span>
                        <span class="line-through">{{ formatCurrency(woodworkScope()?.grandTotalStandard || 0) }}</span>
                      </div>
                      <div class="flex justify-between font-bold text-stone-900 text-sm">
                        <span>Discounted:</span>
                        <span>{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</span>
                      </div>
                    </div>
                  </div>

                  <!-- False Ceiling Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 2</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">False Ceiling Work</h4>
                    @if (project()?.scopes?.falseCeiling) {
                      <div class="space-y-1 text-xs">
                        <div class="flex justify-between text-stone-500">
                          <span>Area:</span>
                          <span>{{ falseCeilingScope()?.totalBillableSft }} sft</span>
                        </div>
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Ceiling Total:</span>
                          <span>{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</span>
                        </div>
                      </div>
                    } @else {
                      <p class="text-xs text-stone-500 italic">Not selected for this project</p>
                      <button (click)="setActiveScope('FALSE_CEILING')" class="text-[11px] font-bold text-amber-900 underline mt-1.5">
                        Configure False Ceiling →
                      </button>
                    }
                  </div>

                  <!-- Accessories Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 3</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Kitchen Accessories</h4>
                    @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                      <div class="space-y-1 text-xs">
                        <div class="flex justify-between text-stone-500">
                          <span>Status:</span>
                          <span class="text-emerald-700 font-semibold">Flows into Modular</span>
                        </div>
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Amount:</span>
                          <span>{{ formatCurrency(accessoryScope()?.total || 0) }}</span>
                        </div>
                      </div>
                    } @else {
                      <p class="text-xs text-stone-500 italic">No accessories selected</p>
                      <button (click)="setActiveScope('ACCESSORIES')" class="text-[11px] font-bold text-amber-900 underline mt-1.5">
                        Browse Accessories →
                      </button>
                    }
                  </div>
                </div>

                <!-- Combined Totals Banner -->
                <div class="p-5 rounded-2xl bg-stone-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p class="text-xs text-stone-400">Total Investment Value</p>
                    <p class="text-2xl font-extrabold text-amber-400 mt-0.5">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</p>
                    <p class="text-xs text-stone-300 mt-1">Standard Price: <span class="line-through text-stone-400">{{ formatCurrency(combinedTotals().combinedStandardTotal) }}</span></p>
                  </div>
                  <div class="text-left sm:text-right">
                    <span class="inline-block px-3 py-1 bg-emerald-900/60 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-lg mb-1">
                      Total Savings: {{ formatCurrency(combinedTotals().savingsAmount) }}
                    </span>
                    <p class="text-[11px] text-stone-400">Includes 18% GST on modular scope</p>
                  </div>
                </div>
              </div>

              <!-- Payment Schedule Table -->
              <div class="bg-white rounded-2xl p-6 border border-stone-200/90 shadow-xs">
                <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200 mb-4">
                  <div>
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Commercial Milestones</span>
                    <h3 class="text-base font-bold text-stone-900">Payment Schedule</h3>
                    <p class="text-xs text-stone-500">Milestone total must equal project grand total ({{ formatCurrency(combinedTotals().combinedGrandTotal) }})</p>
                  </div>

                  <div class="flex items-center gap-2">
                    <button (click)="addPaymentMilestone()"
                            class="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 shadow-xs flex items-center gap-1">
                      <app-icon name="Plus" [size]="12" />
                      <span>Add Milestone</span>
                    </button>
                    <button (click)="autoBalanceMilestones()"
                            class="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 shadow-xs">
                      Auto-Balance Milestones
                    </button>
                  </div>
                </div>

                <!-- Validation Alert -->
                @if (!paymentValidation().valid) {
                  <div class="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
                    <span>
                      ⚠️ Milestones sum ({{ formatCurrency(paymentValidation().currentSum) }}) differs from Grand Total by
                      <strong>{{ formatCurrency(paymentValidation().difference) }}</strong>.
                    </span>
                    <button (click)="autoBalanceMilestones()" class="underline font-bold text-red-900">Balance now</button>
                  </div>
                } @else {
                  <div class="mb-4 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <app-icon name="Check" [size]="14" />
                    <span>Payment schedule perfectly balanced to grand total!</span>
                  </div>
                }

                <div class="space-y-2.5">
                  @for (m of paymentSchedule(); track m.id; let idx = $index) {
                    <div [attr.data-reorder-list]="'paymentMilestones'"
                         [attr.data-reorder-idx]="idx"
                         [class]="getRowDragClass('paymentMilestones', idx, 'p-3 rounded-xl border border-stone-200 bg-stone-50/60 flex items-center justify-between gap-3 text-xs transition-all')">
                      <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: 'paymentMilestones', idx: idx, count: paymentSchedule().length, label: m.label }" />
                      <div class="flex-1 min-w-0">
                        <input type="text" [(ngModel)]="m.label" (blur)="onPaymentScheduleChanged()"
                               class="font-semibold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:outline-none w-full" />
                        <input type="text" [(ngModel)]="m.notes" (blur)="onPaymentScheduleChanged()"
                               placeholder="Milestone notes..."
                               class="text-[11px] text-stone-400 mt-0.5 bg-transparent border-b border-transparent hover:border-stone-300 focus:outline-none w-full" />
                      </div>
                      <div class="w-32 text-right">
                        <input type="number" min="0" [(ngModel)]="m.amount" (ngModelChange)="onPaymentScheduleChanged()"
                               class="w-full text-right font-bold text-stone-900 px-2 py-1 rounded border border-stone-300 bg-white" />
                      </div>
                      <button (click)="deletePaymentMilestone(idx)" class="text-stone-300 hover:text-red-600 p-1 transition-colors" title="Delete milestone">
                        <app-icon name="X" [size]="13" />
                      </button>
                    </div>
                  }
                </div>
              </div>

            </div>
          </main>
        }

      </div>

      <!-- Quotation Summary Slide-over Drawer (opened via Preview button next to Reset Demo) -->
      @if (summaryDrawerOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-30" (click)="summaryDrawerOpen.set(false)"></div>
        <aside class="fixed right-0 top-0 h-full w-80 max-w-full bg-[#1a1714] text-white flex flex-col justify-between overflow-y-auto border-l border-stone-800 shadow-2xl z-40">
          <div class="p-5">

            <!-- Panel Header -->
            <div class="flex items-center justify-between pb-3.5 border-b border-stone-800 mb-4">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-widest text-amber-400">LA ITALIYA</span>
                <p class="text-xs font-bold text-stone-200">Quotation Summary</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-bold text-stone-400 bg-stone-800 px-2 py-0.5 rounded-full">
                  {{ project()?.quotationNumber || 'Draft' }}
                </span>
                <button (click)="summaryDrawerOpen.set(false)" class="text-stone-400 hover:text-white p-0.5" title="Close Summary">
                  <app-icon name="X" [size]="16" />
                </button>
              </div>
            </div>

            <!-- Commercial breakdown rows -->
            <div class="space-y-2.5 text-xs">
              <!-- Modular Woodwork -->
              <div class="flex justify-between items-center text-stone-300">
                <span>Modular Woodwork</span>
                <span class="font-bold text-white">{{ formatCurrency((project()?.scopes?.woodwork ?? true) ? (woodworkScope()?.totalDiscounted || 0) : 0) }}</span>
              </div>
              <div class="flex justify-between text-[11px] text-stone-400 pl-2">
                <span>Std Price:</span>
                <span class="line-through">{{ formatCurrency((project()?.scopes?.woodwork ?? true) ? (woodworkScope()?.totalStandard || 0) : 0) }}</span>
              </div>

              <!-- False Ceiling -->
              <div class="flex justify-between items-center text-stone-300 pt-1 border-t border-stone-800/80">
                <span>False Ceiling Scope</span>
                @if (project()?.scopes?.falseCeiling) {
                  <span class="font-bold text-white">{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</span>
                } @else {
                  <span class="text-stone-500 italic text-[11px]">Not selected</span>
                }
              </div>

              <!-- Accessories -->
              <div class="flex justify-between items-center text-stone-300 pt-1 border-t border-stone-800/80">
                <span>Accessories Total</span>
                @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                  <span class="text-stone-300 font-medium">{{ formatCurrency(accessoryScope()?.total || 0) }}</span>
                } @else {
                  <span class="text-stone-500 italic text-[11px]">Not selected</span>
                }
              </div>
              @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                <p class="text-[10px] text-amber-500/80 italic pl-2 leading-none">Flows into Modular extras</p>
              }

              <!-- GST -->
              <div class="flex justify-between items-center text-stone-400 pt-2 border-t border-stone-800">
                <span>GST ({{ woodworkScope()?.gstPercent ?? 18 }}% on Modular)</span>
                <span class="text-stone-200">{{ formatCurrency((project()?.scopes?.woodwork ?? true) ? (woodworkScope()?.gstDiscounted || 0) : 0) }}</span>
              </div>

              <!-- Grand Total -->
              <div class="flex justify-between items-center text-sm font-bold text-white pt-3 border-t border-stone-700">
                <span>Grand Total</span>
                <span class="text-amber-400 text-lg font-extrabold">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</span>
              </div>

              <!-- You Save Banner -->
              <div class="mt-3 p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-600/30 text-emerald-300 text-xs text-center font-bold">
                🎉 Client Saves {{ formatCurrency(combinedTotals().savingsAmount) }}
              </div>
            </div>

            <!-- Client Info Card -->
            <div class="mt-5 p-3.5 rounded-xl bg-stone-900 border border-stone-800 text-xs">
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-[10px] uppercase font-bold text-stone-400">Client Details</span>
                <button (click)="openClientPanel()" class="text-amber-400 hover:text-amber-300 font-semibold underline text-[11px]">Edit</button>
              </div>
              @if (project()?.client?.name) {
                <p class="font-bold text-white text-sm truncate">{{ project()!.client!.name }}</p>
                @if (project()?.client?.phone) {
                  <p class="text-stone-400 text-[11px] mt-0.5">📞 {{ project()!.client!.phone }}</p>
                }
                @if (project()?.client?.address) {
                  <p class="text-stone-400 text-[11px] mt-0.5 truncate">📍 {{ project()!.client!.address }}</p>
                }
              } @else {
                <p class="text-stone-500 italic">No client details assigned</p>
              }
            </div>

          </div>

          <!-- Bottom CTA -->
          <div class="p-5 border-t border-stone-800 bg-[#141210]">
            <button
              class="w-full py-3 rounded-xl text-sm font-bold text-white shadow-lg btn-gold flex items-center justify-center gap-2 transition-transform active:scale-95"
              (click)="summaryDrawerOpen.set(false); goToPreview()">
              <span>Generate Client Proposal →</span>
            </button>
          </div>
        </aside>
      }

      <!-- Client Details Slide-over Drawer -->
      @if (uiState.clientPanelOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-40" (click)="uiState.closeClientPanel()"></div>
        <div class="fixed right-0 top-0 h-full w-96 bg-white shadow-2xl z-50 flex flex-col border-l border-stone-200">
          <div class="flex items-center justify-between px-6 py-4 border-b border-stone-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-widest text-amber-800">Proposal Metadata</span>
              <h3 class="font-bold text-stone-900 text-base">Client &amp; Site Details</h3>
            </div>
            <button (click)="uiState.closeClientPanel()" class="text-stone-400 hover:text-stone-700">
              <app-icon name="X" [size]="18" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-6 space-y-4">
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                Client Full Name <span class="text-red-500">*</span>
              </label>
              <input type="text" [(ngModel)]="clientName"
                     class="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="e.g. RK Traders (Mr. Rajesh Kumar)" />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Phone Number</label>
              <input type="tel" [(ngModel)]="clientPhone"
                     class="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="+91 98490 12345" />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Email Address</label>
              <input type="email" [(ngModel)]="clientEmail"
                     class="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="rajesh.rk@example.com" />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Site / Property Location</label>
              <textarea [(ngModel)]="clientAddress" rows="3"
                        class="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 resize-none"
                        placeholder="Flat 402, Rajapushpa Atria, Kokapet, Financial District, Hyderabad"></textarea>
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Quotation Valid Until</label>
              <input type="date" [(ngModel)]="clientValidUntil"
                     class="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
            </div>
          </div>

          <div class="p-6 border-t border-stone-200 flex gap-3 bg-stone-50">
            <button (click)="uiState.closeClientPanel()" class="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-sm font-semibold hover:bg-white">
              Cancel
            </button>
            <button (click)="saveClient()" [disabled]="!clientName.trim()"
                    class="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white btn-gold shadow-xs disabled:opacity-40">
              Save Details
            </button>
          </div>
        </div>
      }

      <!-- Add Room Modal -->
      @if (isAddRoomModalOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4" (click)="closeAddRoomModal()">
          <div class="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 class="text-base font-bold text-stone-900">Add Space / Room</h3>
              <button (click)="closeAddRoomModal()" class="text-stone-400 hover:text-stone-700">
                <app-icon name="X" [size]="16" />
              </button>
            </div>

            <div class="mb-4">
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">Quick Pick Standard Rooms</label>
              <div class="flex flex-wrap gap-1.5">
                @for (sugg of quickRoomSuggestions; track sugg) {
                  <button (click)="confirmAddRoom(sugg)"
                          class="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-amber-100 hover:text-amber-950 text-stone-700 transition-colors">
                    + {{ sugg }}
                  </button>
                }
              </div>
            </div>

            <div class="mb-5">
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Or Enter Custom Name</label>
              <input type="text" [(ngModel)]="newRoomNameInput" (keydown.enter)="confirmAddRoom()"
                     placeholder="e.g. Home Theatre, Penthouse Terrace"
                     class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
            </div>

            <div class="flex justify-end gap-2">
              <button (click)="closeAddRoomModal()" class="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-200 text-stone-600 hover:bg-stone-50">Cancel</button>
              <button (click)="confirmAddRoom()" [disabled]="!newRoomNameInput.trim()"
                      class="px-4 py-2 rounded-xl text-xs font-semibold text-white btn-gold disabled:opacity-40">
                Add Room
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Add False Ceiling Room Modal -->
      @if (isAddCeilingModalOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4" (click)="closeAddCeilingModal()">
          <div class="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 class="text-base font-bold text-stone-900">Add Ceiling Room</h3>
              <button (click)="closeAddCeilingModal()" class="text-stone-400 hover:text-stone-700">
                <app-icon name="X" [size]="16" />
              </button>
            </div>

            <div class="mb-4">
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">Quick Pick Room</label>
              <div class="flex flex-wrap gap-1.5">
                @for (sugg of quickRoomSuggestions; track sugg) {
                  <button (click)="confirmAddCeilingRoom(sugg)"
                          class="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-amber-100 hover:text-amber-950 text-stone-700 transition-colors">
                    + {{ sugg }}
                  </button>
                }
              </div>
            </div>

            <div class="mb-5">
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Or Enter Custom Name</label>
              <input type="text" [(ngModel)]="newCeilingRoomNameInput" (keydown.enter)="confirmAddCeilingRoom()"
                     placeholder="e.g. Master Bedroom"
                     class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
            </div>

            <div class="flex justify-end gap-2">
              <button (click)="closeAddCeilingModal()" class="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-200 text-stone-600 hover:bg-stone-50">Cancel</button>
              <button (click)="confirmAddCeilingRoom()" [disabled]="!newCeilingRoomNameInput.trim()"
                      class="px-4 py-2 rounded-xl text-xs font-semibold text-white btn-gold disabled:opacity-40">
                Add Ceiling Room
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Add Custom Unit Group Modal -->
      @if (isAddCustomGroupModalOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4" (click)="closeAddCustomGroupModal()">
          <div class="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 class="text-base font-bold text-stone-900">Add Custom Unit Group</h3>
              <button (click)="closeAddCustomGroupModal()" class="text-stone-400 hover:text-stone-700">
                <app-icon name="X" [size]="16" />
              </button>
            </div>

            <div class="mb-5">
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Unit Group Title</label>
              <input type="text" [(ngModel)]="newGroupNameInput" (keydown.enter)="confirmAddCustomGroup()"
                     placeholder="e.g. Accent Wall Paneling, Vanity Niche"
                     class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
              <p class="text-[11px] text-stone-400 mt-1">Creates a new group where you can add custom lines, finishes, and dimensions.</p>
            </div>

            <div class="flex justify-end gap-2">
              <button (click)="closeAddCustomGroupModal()" class="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-200 text-stone-600 hover:bg-stone-50">Cancel</button>
              <button (click)="confirmAddCustomGroup()" [disabled]="!newGroupNameInput.trim()"
                      class="px-4 py-2 rounded-xl text-xs font-semibold text-white btn-gold disabled:opacity-40">
                Create Group
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Add Custom Accessory Modal -->
      @if (isAddCustomAccessoryModalOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4" (click)="closeAddAccessoryModal()">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 class="text-base font-bold text-stone-900">Add Hardware / Accessory</h3>
              <button (click)="closeAddAccessoryModal()" class="text-stone-400 hover:text-stone-700">
                <app-icon name="X" [size]="16" />
              </button>
            </div>

            <div class="space-y-3 mb-5">
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Item Name</label>
                <input type="text" [(ngModel)]="newAccessoryName"
                       placeholder="e.g. Magic Corner, Wine Glass Rack"
                       class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Description / Spec</label>
                <input type="text" [(ngModel)]="newAccessoryDesc"
                       placeholder="e.g. SS304 Soft-close mechanism"
                       class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Rate (₹ / unit)</label>
                  <input type="number" min="0" [(ngModel)]="newAccessoryRate"
                         class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-stone-400" />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Quantity</label>
                  <input type="number" min="1" [(ngModel)]="newAccessoryQty"
                         class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-stone-400" />
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-2">
              <button (click)="closeAddAccessoryModal()" class="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-200 text-stone-600 hover:bg-stone-50">Cancel</button>
              <button (click)="confirmAddCustomAccessory()" [disabled]="!newAccessoryName.trim()"
                      class="px-4 py-2 rounded-xl text-xs font-semibold text-white btn-gold disabled:opacity-40">
                Add to Accessories
              </button>
            </div>
          </div>
        </div>
      }

    </div>
  `,
})
export class BuilderPageComponent implements OnInit, OnDestroy {
  @ViewChildren('canvasScroll') private canvasContainers?: QueryList<ElementRef<HTMLElement>>;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private ngZone = inject(NgZone);
  projectService = inject(ProjectService);
  private pricingService = inject(PricingService);
  settingsService = inject(SettingsService);
  uiState = inject(UiStateService);

  readonly rateCardFinishes = RATE_CARD;
  readonly unitPresets = UNIT_GROUP_PRESETS;
  readonly qualityTiers = computed(() => [
    ...QUALITY_TIERS,
    ...(this.settingsService.settings().customQualityTiers ?? []),
  ]);
  readonly productSuggestions = WOODWORK_PRODUCT_SUGGESTIONS;

  projectId = signal<string>('');
  activeScope = signal<'MODULAR' | 'FALSE_CEILING' | 'ACCESSORIES' | 'SUMMARY'>('FALSE_CEILING');
  selectedWoodworkRoomId = signal<string | null>(null);
  summaryDrawerOpen = signal<boolean>(false);

  activeDrag = signal<{
    listKey: string;
    fromIndex: number;
    overIndex: number;
    count: number;
    label: string;
  } | null>(null);
  recentlyMoved = signal<{ listKey: string; index: number } | null>(null);

  private pendingDrag: {
    listKey: string;
    fromIndex: number;
    count: number;
    label: string;
    startX: number;
    startY: number;
  } | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private autoScrollRaf: number | null = null;
  private dragCleanup?: () => void;
  private recentMoveTimer?: ReturnType<typeof setTimeout>;

  ngOnDestroy(): void {
    this.cleanupPointerDrag();
    if (this.recentMoveTimer) {
      clearTimeout(this.recentMoveTimer);
    }
  }

  toggleSummaryDrawer(): void {
    this.summaryDrawerOpen.update(v => !v);
  }

  startRowPointerDrag(
    event: PointerEvent,
    listKey: string,
    index: number,
    count: number,
    label?: string
  ): void {
    if (event.button !== 0 || count <= 1) return;
    event.preventDefault();
    event.stopPropagation();
    this.cleanupPointerDrag();

    this.pendingDrag = {
      listKey,
      fromIndex: index,
      count,
      label: label?.trim() || `Row #${index + 1}`,
      startX: event.clientX,
      startY: event.clientY,
    };
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;

    this.ngZone.runOutsideAngular(() => {
      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!this.pendingDrag) return;
        this.lastPointerX = moveEvent.clientX;
        this.lastPointerY = moveEvent.clientY;

        if (!this.activeDrag()) {
          const dist = Math.hypot(
            moveEvent.clientX - this.pendingDrag.startX,
            moveEvent.clientY - this.pendingDrag.startY
          );
          if (dist < 4) return;

          const { listKey: lk, fromIndex, count: cnt, label: lbl } = this.pendingDrag;
          document.body.style.userSelect = 'none';
          document.body.style.cursor = 'grabbing';

          this.ngZone.run(() => {
            this.activeDrag.set({
              listKey: lk,
              fromIndex,
              overIndex: fromIndex,
              count: cnt,
              label: lbl,
            });
          });
          this.startAutoScrollLoop();
        }

        this.updateDragOverFromCoords(moveEvent.clientX, moveEvent.clientY);
      };

      const onPointerUp = () => {
        this.ngZone.run(() => this.finishPointerDrag(true));
      };

      const onKeyDown = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === 'Escape') {
          this.ngZone.run(() => this.finishPointerDrag(false));
        }
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('keydown', onKeyDown);

      this.dragCleanup = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
      };
    });
  }

  private updateDragOverFromCoords(clientX: number, clientY: number): void {
    const current = this.activeDrag();
    if (!current) return;
    const nextOver = this.findTargetReorderIndex(current.listKey, clientX, clientY, current.overIndex);
    if (nextOver !== current.overIndex) {
      this.ngZone.run(() => {
        this.activeDrag.update(d => (d ? { ...d, overIndex: nextOver } : null));
      });
    }
  }

  private findTargetReorderIndex(
    listKey: string,
    clientX: number,
    clientY: number,
    fallback: number
  ): number {
    const allEls = Array.from(document.querySelectorAll<HTMLElement>('[data-reorder-list]')).filter(
      el => el.dataset['reorderList'] === listKey
    );
    if (!allEls.length) return fallback;

    let bestIdx = fallback;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const el of allEls) {
      const idx = Number(el.dataset['reorderIdx']);
      if (Number.isNaN(idx)) continue;
      const rect = el.getBoundingClientRect();

      if (
        clientX >= rect.left - 8 &&
        clientX <= rect.right + 8 &&
        clientY >= rect.top - 4 &&
        clientY <= rect.bottom + 4
      ) {
        return idx;
      }

      const dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
      const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }

  private startAutoScrollLoop(): void {
    if (this.autoScrollRaf !== null) return;
    const step = () => {
      const drag = this.activeDrag();
      if (!drag) {
        this.autoScrollRaf = null;
        return;
      }
      const container = this.canvasContainers?.first?.nativeElement;
      if (container) {
        const rect = container.getBoundingClientRect();
        const edgeThreshold = 72;
        let delta = 0;
        if (this.lastPointerY < rect.top + edgeThreshold) {
          delta = -Math.max(4, Math.ceil((rect.top + edgeThreshold - this.lastPointerY) / 4));
        } else if (this.lastPointerY > rect.bottom - edgeThreshold) {
          delta = Math.max(4, Math.ceil((this.lastPointerY - (rect.bottom - edgeThreshold)) / 4));
        }
        if (delta !== 0) {
          container.scrollTop += delta;
          this.updateDragOverFromCoords(this.lastPointerX, this.lastPointerY);
        }
      }
      this.autoScrollRaf = requestAnimationFrame(step);
    };
    this.autoScrollRaf = requestAnimationFrame(step);
  }

  private finishPointerDrag(commit: boolean): void {
    const drag = this.activeDrag();
    this.cleanupPointerDrag();
    if (commit && drag && drag.fromIndex !== drag.overIndex) {
      this.moveSectionRow(drag.listKey, drag.fromIndex, drag.overIndex);
    }
  }

  private cleanupPointerDrag(): void {
    if (this.dragCleanup) {
      this.dragCleanup();
      this.dragCleanup = undefined;
    }
    if (this.autoScrollRaf !== null) {
      cancelAnimationFrame(this.autoScrollRaf);
      this.autoScrollRaf = null;
    }
    this.pendingDrag = null;
    if (typeof document !== 'undefined') {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    }
    if (this.activeDrag()) {
      this.activeDrag.set(null);
    }
  }

  private flashMovedRow(listKey: string, index: number): void {
    if (this.recentMoveTimer) {
      clearTimeout(this.recentMoveTimer);
    }
    this.recentlyMoved.set({ listKey, index });
    this.recentMoveTimer = setTimeout(() => {
      this.recentlyMoved.set(null);
    }, 650);
  }

  getRowDragClass(listKey: string, index: number, baseClass: string): string {
    const drag = this.activeDrag();
    if (drag && drag.listKey === listKey) {
      if (drag.fromIndex === index && drag.overIndex === index) {
        return `${baseClass} drag-row-source ring-2 ring-inset ring-amber-600 shadow-md`;
      }
      if (drag.fromIndex === index) {
        return `${baseClass} drag-row-source ring-2 ring-inset ring-amber-500 shadow-sm`;
      }
      if (drag.overIndex === index) {
        return `${baseClass} drag-row-target ring-2 ring-inset ring-amber-700 shadow-md`;
      }
      return baseClass;
    }
    const recent = this.recentlyMoved();
    if (recent && recent.listKey === listKey && recent.index === index) {
      return `${baseClass} !bg-emerald-100/80 [&>td]:!bg-emerald-100/80 ring-2 ring-inset ring-emerald-500`;
    }
    return baseClass;
  }

  private moveArrayItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= list.length ||
      toIndex >= list.length
    ) {
      return list;
    }
    const copy = [...list];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    return copy;
  }

  moveSectionRow(listKey: string, fromIndex: number, toIndex: number): void {
    if (fromIndex === toIndex) return;
    if (!this.applySectionReorder(listKey, fromIndex, toIndex)) return;
    this.flashMovedRow(listKey, toIndex);
  }

  private applySectionReorder(listKey: string, fromIndex: number, toIndex: number): boolean {
    if (listKey === 'unitGroups') {
      const ww = this.woodworkScope();
      const room = this.selectedWoodworkRoom();
      if (!ww || !room) return false;
      const reorderedGroups = this.moveArrayItem(room.groups, fromIndex, toIndex);
      if (reorderedGroups === room.groups) return false;
      const updatedRooms = ww.rooms.map(r => (r.id === room.id ? { ...r, groups: reorderedGroups } : r));
      this.projectService.updateProject(this.projectId(), { woodworkScope: { ...ww, rooms: updatedRooms } });
      return true;
    }

    if (listKey.startsWith('unit:')) {
      const groupId = listKey.slice(5);
      const ww = this.woodworkScope();
      const room = this.selectedWoodworkRoom();
      if (!ww || !room) return false;
      let changed = false;
      const updatedRooms = ww.rooms.map(r =>
        r.id === room.id
          ? {
              ...r,
              groups: r.groups.map(g => {
                if (g.id !== groupId) return g;
                const nextItems = this.moveArrayItem(g.items, fromIndex, toIndex);
                if (nextItems === g.items) return g;
                changed = true;
                return { ...g, items: nextItems };
              }),
            }
          : r
      );
      if (!changed) return false;
      this.projectService.updateProject(this.projectId(), { woodworkScope: { ...ww, rooms: updatedRooms } });
      return true;
    }

    if (listKey === 'woodworkAddons') {
      const ww = this.woodworkScope();
      if (!ww) return false;
      const existing = ww.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(ww.extras, this.currentAccessoryTotal());
      const reordered = this.moveArrayItem(existing, fromIndex, toIndex);
      if (reordered === existing) return false;
      this.projectService.updateProject(this.projectId(), { woodworkScope: { ...ww, extras: { ...ww.extras, addonLines: reordered } } });
      return true;
    }

    if (listKey === 'ceilingRooms') {
      const fc = this.falseCeilingScope();
      if (!fc) return false;
      const reordered = this.moveArrayItem(fc.rooms, fromIndex, toIndex);
      if (reordered === fc.rooms) return false;
      this.projectService.updateProject(this.projectId(), { falseCeilingScope: { ...fc, rooms: reordered } });
      return true;
    }

    if (listKey === 'ceilingAddons') {
      const fc = this.falseCeilingScope();
      if (!fc) return false;
      const existing = fc.addonLines ?? this.pricingService.buildDefaultCeilingAddonLines(fc);
      const reordered = this.moveArrayItem(existing, fromIndex, toIndex);
      if (reordered === existing) return false;
      this.projectService.updateProject(this.projectId(), { falseCeilingScope: { ...fc, addonLines: reordered } });
      return true;
    }

    if (listKey === 'accessories') {
      const acc = this.accessoryScope();
      if (!acc) return false;
      const reordered = this.moveArrayItem(acc.items, fromIndex, toIndex);
      if (reordered === acc.items) return false;
      this.projectService.updateProject(this.projectId(), { accessoryScope: { ...acc, items: reordered } });
      return true;
    }

    if (listKey === 'paymentMilestones') {
      const sched = this.paymentSchedule();
      const reordered = this.moveArrayItem(sched, fromIndex, toIndex);
      if (reordered === sched) return false;
      this.projectService.updateProject(this.projectId(), { paymentSchedule: reordered });
      return true;
    }

    return false;
  }

  // Modals & Inputs
  isAddRoomModalOpen = signal(false);
  newRoomNameInput = '';
  quickRoomSuggestions = [
    'Entrance',
    'Corridor',
    'Living room',
    'Dining room',
    'Kitchen',
    'Bedroom',
    'Walk-in wardrobe',
    'Bathroom',
    'Study',
    'Nursery',
    'Elderly room',
    'Video room',
    'Laundry',
    'Storage',
    'Balcony',
    'Office',
    'Terrace',
    'Basement',
    'Garage',
    'Untitled',
    'Customized',
    'Outdoors',
    'Hall / Living Room',
    'Master Bedroom',
    'Dining',
    'Pooja',
    'Children Bedroom',
    'Guest Bedroom',
    'Vanity & Shoe Rack',
    'Foyer',
    'Home Theatre',
  ];

  isAddCeilingModalOpen = signal(false);
  newCeilingRoomNameInput = '';

  isAddCustomGroupModalOpen = signal(false);
  newGroupNameInput = 'Custom Unit';

  isAddCustomAccessoryModalOpen = signal(false);
  newAccessoryName = '';
  newAccessoryDesc = '';
  newAccessoryRate = 2500;
  newAccessoryQty = 1;

  // Client form transient state
  clientName = '';
  clientPhone = '';
  clientEmail = '';
  clientAddress = '';
  clientValidUntil = '';

  project = computed(() => this.projectService.getProject(this.projectId()));

  woodworkScope = computed((): WoodworkScope | undefined => {
    return this.project()?.woodworkScope;
  });

  falseCeilingScope = computed((): FalseCeilingScope | undefined => {
    return this.project()?.falseCeilingScope;
  });

  accessoryScope = computed((): AccessoryScope | undefined => {
    return this.project()?.accessoryScope;
  });

  selectedAccessoryCount = computed((): number => {
    return (this.accessoryScope()?.items || []).filter(i => (i.quantity || 0) > 0).length;
  });

  paymentSchedule = computed((): PaymentMilestone[] => {
    return this.project()?.paymentSchedule || [];
  });

  selectedWoodworkRoom = computed((): WoodworkRoom | undefined => {
    const ww = this.woodworkScope();
    if (!ww || !ww.rooms.length) return undefined;
    return ww.rooms.find(r => r.id === this.selectedWoodworkRoomId()) ?? ww.rooms[0];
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

  paymentValidation = computed(() => {
    const schedule = this.paymentSchedule();
    const grand = this.combinedTotals().combinedGrandTotal;
    return this.pricingService.validatePaymentSchedule(schedule, grand);
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('projectId') || params.get('id');
      if (id) {
        this.projectId.set(id);
        this.ensureProjectScopes();
        this.activeScope.set('FALSE_CEILING');
        const ww = this.woodworkScope();
        if (ww && ww.rooms.length) {
          if (!this.selectedWoodworkRoomId() || !ww.rooms.some(r => r.id === this.selectedWoodworkRoomId())) {
            this.selectedWoodworkRoomId.set(ww.rooms[0].id);
          }
        }
        this.scrollCanvasToTop();
      }
    });
  }

  getRoomIcon(name: string): string {
    return getRoomIcon(name);
  }

  formatCurrency(val: number): string {
    return this.pricingService.formatCurrency(val);
  }

  private scrollCanvasToTop(): void {
    const resetScroll = () => {
      this.canvasContainers?.forEach(ref => {
        ref.nativeElement.scrollTop = 0;
      });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    resetScroll();
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => resetScroll());
    }
  }

  setActiveScope(scope: 'MODULAR' | 'FALSE_CEILING' | 'ACCESSORIES' | 'SUMMARY'): void {
    this.activeScope.set(scope);
    this.projectService.updateProject(this.projectId(), { activeScope: scope });
    this.scrollCanvasToTop();
  }

  selectWoodworkRoom(id: string): void {
    this.selectedWoodworkRoomId.set(id);
    this.scrollCanvasToTop();
  }

  openAddRoomModal(): void {
    this.newRoomNameInput = '';
    this.isAddRoomModalOpen.set(true);
  }

  closeAddRoomModal(): void {
    this.isAddRoomModalOpen.set(false);
  }

  confirmAddRoom(name?: string): void {
    const rName = (name || this.newRoomNameInput).trim();
    if (!rName) return;

    const ww = this.woodworkScope();
    if (!ww) return;

    const newRoom: WoodworkRoom = {
      id: `ww-rm-${Date.now()}`,
      name: rName,
      groups: [],
      subtotalStandard: 0,
      subtotalDiscounted: 0,
    };

    const updatedRooms = [...ww.rooms, newRoom];
    const updatedWW = this.pricingService.calcWoodworkScope(
      { ...ww, rooms: updatedRooms },
      this.currentAccessoryTotal()
    );

    this.projectService.updateProject(this.projectId(), { woodworkScope: updatedWW });
    this.selectWoodworkRoom(newRoom.id);
    this.closeAddRoomModal();
  }

  addWoodworkRoom(): void {
    this.openAddRoomModal();
  }

  deleteSelectedWoodworkRoom(): void {
    const current = this.selectedWoodworkRoom();
    if (!current) return;

    const ww = this.woodworkScope();
    if (!ww) return;

    const updatedRooms = ww.rooms.filter(r => r.id !== current.id);
    const updatedWW = this.pricingService.calcWoodworkScope(
      { ...ww, rooms: updatedRooms },
      this.currentAccessoryTotal()
    );

    this.projectService.updateProject(this.projectId(), { woodworkScope: updatedWW });
    if (updatedRooms.length) {
      this.selectWoodworkRoom(updatedRooms[0].id);
    } else {
      this.selectedWoodworkRoomId.set(null);
      this.scrollCanvasToTop();
    }
  }

  openAddCustomGroupModal(): void {
    this.newGroupNameInput = 'Custom Unit';
    this.isAddCustomGroupModalOpen.set(true);
  }

  closeAddCustomGroupModal(): void {
    this.isAddCustomGroupModalOpen.set(false);
  }

  confirmAddCustomGroup(): void {
    const room = this.selectedWoodworkRoom();
    if (!room) return;
    const name = this.newGroupNameInput.trim() || 'Custom Unit';
    this.addBlankUnitGroup(room, name);
    this.closeAddCustomGroupModal();
  }

  addPresetByName(name: string): void {
    const room = this.selectedWoodworkRoom();
    if (!room) return;
    const preset = this.unitPresets.find(p => p.name === name || p.name.includes(name));
    if (preset) {
      this.applyUnitPreset(room, preset);
    }
  }

  onSelectUnitPreset(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const presetId = select.value;
    if (!presetId) return;

    const room = this.selectedWoodworkRoom();
    if (!room) return;

    if (presetId === 'custom') {
      this.openAddCustomGroupModal();
    } else {
      const preset = this.unitPresets.find(p => p.id === presetId);
      if (preset) {
        this.applyUnitPreset(room, preset);
      }
    }
    select.value = '';
  }

  applyUnitPreset(room: WoodworkRoom, preset: UnitGroupPreset): void {
    const ww = this.woodworkScope();
    const projectTier = this.project()?.tier || 'Standard';
    const items: WoodworkLineItem[] = preset.defaultItems.map((di, idx) => {
      const matched = this.rateCardFinishes.find(rc => rc.product === di.product && rc.finish === di.finish)
        ?? this.rateCardFinishes.find(rc => rc.product === di.product);
      const useTierLookup =
        !di.rateOverride &&
        getProductFinishCategory(di.product) !== 'HARDWARE' &&
        /^(pre-lam|laminate|acrylic|polymer|veneer|glass|pu|lacquer|ss|wallpaper|texture paint|mirror paneling)$/i.test(
          (di.finish || '').trim()
        );
      const tierResolved = useTierLookup
        ? this.resolveQualityFinish(di.product, di.finish, projectTier, 'Hettich')
        : null;
      const unitType = tierResolved?.unit ?? matched?.unit ?? 'sft';
      const area = (unitType === 'nos' || unitType === 'set')
        ? (di.height || 1)
        : Math.max(0, (di.width * di.height) - di.deduction);
      const baseRate = tierResolved ? tierResolved.rate : di.baseRate;
      const discountPct = this.defaultDiscountPercent();
      const netRate = di.rateOverride ?? (
        discountPct === 25 && !tierResolved
          ? di.netRate
          : Math.round((baseRate * (1 - discountPct / 100)) / 10) * 10
      );
      return {
        id: `item-${Date.now()}-${idx}`,
        product: di.product,
        quality: projectTier,
        finish: tierResolved ? tierResolved.finish : di.finish,
        width: di.width,
        height: di.height,
        deduction: di.deduction,
        area,
        baseRate,
        netRate,
        standardPrice: area * baseRate,
        discountedPrice: area * netRate,
        hinges: di.hinges,
        hingeBrand: isFrameAndShutterProduct(di.product) && di.hinges ? 'Hettich' : undefined,
        rateOverride: di.rateOverride,
        remarks: di.remarks,
        unitType,
      };
    });

    const newGroup: WoodworkUnitGroup = {
      id: `grp-${Date.now()}`,
      name: preset.name,
      items,
      subtotalStandard: items.reduce((s, i) => s + i.standardPrice, 0),
      subtotalDiscounted: items.reduce((s, i) => s + i.discountedPrice, 0),
    };

    if (!ww) return;
    const updatedRooms = ww.rooms.map(r => r.id === room.id ? { ...r, groups: [...r.groups, newGroup] } : r);
    const recalculated = this.pricingService.calcWoodworkScope({ ...ww, rooms: updatedRooms }, this.currentAccessoryTotal());
    this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
  }

  addBlankUnitGroup(room: WoodworkRoom, name: string): void {
    const ww = this.woodworkScope();
    if (!ww) return;
    const projectTier = this.project()?.tier || 'Standard';
    const resolved = this.resolveQualityFinish('Base Unit', 'Laminate', projectTier);
    const baseRate = resolved?.rate ?? 1880;
    const discountPct = this.defaultDiscountPercent();
    const netRate = Math.round((baseRate * (1 - discountPct / 100)) / 10) * 10;
    const newGroup: WoodworkUnitGroup = {
      id: `grp-${Date.now()}`,
      name,
      items: [
        {
          id: `item-${Date.now()}-0`,
          product: 'Base Unit',
          quality: projectTier,
          finish: resolved?.finish ?? 'Laminate',
          width: 6,
          height: 2.5,
          deduction: 0,
          area: 15,
          baseRate,
          netRate,
          standardPrice: 15 * baseRate,
          discountedPrice: 15 * netRate,
          hinges: true,
          unitType: 'sft',
        }
      ],
      subtotalStandard: 15 * baseRate,
      subtotalDiscounted: 15 * netRate,
    };
    const updatedRooms = ww.rooms.map(r => r.id === room.id ? { ...r, groups: [...r.groups, newGroup] } : r);
    const recalculated = this.pricingService.calcWoodworkScope({ ...ww, rooms: updatedRooms }, this.currentAccessoryTotal());
    this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
  }

  addLineItemToGroup(group: WoodworkUnitGroup): void {
    const ww = this.woodworkScope();
    const room = this.selectedWoodworkRoom();
    if (!ww || !room) return;
    const projectTier = this.project()?.tier || 'Standard';
    const resolved = this.resolveQualityFinish('Base Unit', 'Laminate', projectTier);
    const discountPct = this.defaultDiscountPercent();
    const baseRate = resolved?.rate ?? 1880;
    const netRate = Math.round((baseRate * (1 - discountPct / 100)) / 10) * 10;
    const area = 10;
    const newItem: WoodworkLineItem = {
      id: `item-${Date.now()}`,
      product: 'Base Unit',
      quality: projectTier,
      finish: resolved?.finish ?? 'Laminate',
      width: 4,
      height: 2.5,
      deduction: 0,
      area,
      baseRate,
      netRate,
      standardPrice: area * baseRate,
      discountedPrice: area * netRate,
      hinges: true,
      unitType: 'sft',
    };
    const updatedRooms = ww.rooms.map(r =>
      r.id === room.id
        ? { ...r, groups: r.groups.map(g => g.id === group.id ? { ...g, items: [...g.items, newItem] } : g) }
        : r
    );
    const recalculated = this.pricingService.calcWoodworkScope({ ...ww, rooms: updatedRooms }, this.currentAccessoryTotal());
    this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
  }

  deleteLineItem(group: WoodworkUnitGroup, index: number): void {
    const ww = this.woodworkScope();
    const room = this.selectedWoodworkRoom();
    if (!ww || !room) return;
    const updatedRooms = ww.rooms.map(r =>
      r.id === room.id
        ? { ...r, groups: r.groups.map(g => g.id === group.id ? { ...g, items: g.items.filter((_, idx) => idx !== index) } : g) }
        : r
    );
    const recalculated = this.pricingService.calcWoodworkScope({ ...ww, rooms: updatedRooms }, this.currentAccessoryTotal());
    this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
  }

  deleteUnitGroup(index: number): void {
    const ww = this.woodworkScope();
    const room = this.selectedWoodworkRoom();
    if (!ww || !room) return;
    const updatedRooms = ww.rooms.map(r =>
      r.id === room.id
        ? { ...r, groups: r.groups.filter((_, idx) => idx !== index) }
        : r
    );
    const recalculated = this.pricingService.calcWoodworkScope({ ...ww, rooms: updatedRooms }, this.currentAccessoryTotal());
    this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
  }

  defaultDiscountPercent(): number {
    return this.settingsService.settings().defaultDiscountPercent ?? 25;
  }

  getItemQuality(item: WoodworkLineItem): ProjectTier {
    return item.quality ?? this.project()?.tier ?? 'Standard';
  }

  isFrameAndShutter(product: string): boolean {
    return isFrameAndShutterProduct(product);
  }

  getEffectiveHingeBrandForItem(item: WoodworkLineItem): HingeBrand {
    return getEffectiveHingeBrand(item);
  }

  getFinishOptionsForItem(item: WoodworkLineItem): ResolvedFinishOption[] {
    const quality = this.getItemQuality(item);
    const hingeBrand = this.getEffectiveHingeBrandForItem(item);
    return getFinishesForProductAndQuality(
      item.product,
      quality,
      hingeBrand,
      this.settingsService.settings().customFinishRates ?? []
    );
  }

  private resolveQualityFinish(
    product: string,
    finish: string,
    quality: ProjectTier,
    hingeBrand: HingeBrand = 'Hettich'
  ): ResolvedFinishOption | null {
    return resolveRateCardTierRate(
      product,
      finish,
      quality,
      hingeBrand,
      this.settingsService.settings().customFinishRates ?? []
    );
  }

  isKnownFinishForItem(item: WoodworkLineItem): boolean {
    const target = (item.finish || '').trim().toLowerCase();
    return this.getFinishOptionsForItem(item).some(o => o.finish.toLowerCase() === target);
  }

  onProjectTierChange(newTier: ProjectTier): void {
    const proj = this.project();
    if (!proj) return;
    const prevTier = proj.tier || 'Standard';
    if (prevTier === newTier) return;

    let updatedWoodwork = proj.woodworkScope;
    if (updatedWoodwork) {
      const prevProfileRate = DECOR_FINISH_TIERS.profileLights[prevTier] ?? DECOR_FINISH_TIERS.profileLights['Standard'];
      const nextProfileRate = DECOR_FINISH_TIERS.profileLights[newTier] ?? DECOR_FINISH_TIERS.profileLights['Standard'];
      const updatedRooms = updatedWoodwork.rooms.map(rm => ({
        ...rm,
        groups: rm.groups.map(grp => {
          const discountPct = this.defaultDiscountPercent();
          return {
            ...grp,
            items: grp.items.map(it => {
              if (it.quality && it.quality !== prevTier) return it;
              const hingeBrand = isFrameAndShutterProduct(it.product) ? getEffectiveHingeBrand(it) : 'Hettich';
              const resolved = this.resolveQualityFinish(it.product, it.finish, newTier, hingeBrand);
              if (!resolved) {
                return { ...it, quality: newTier };
              }
              const netRate = Math.round((resolved.rate * (1 - discountPct / 100)) / 10) * 10;
              return {
                ...it,
                quality: newTier,
                finish: resolved.finish,
                baseRate: resolved.rate,
                netRate,
                rateOverride: undefined,
                standardPrice: it.area * resolved.rate,
                discountedPrice: it.area * netRate,
              };
            }),
          };
        }),
      }));

      const updatedAddonLines = (updatedWoodwork.extras?.addonLines || []).map(l => {
        if (
          (l.kind === 'ww_profile_lights' || l.kind === 'ww_indirect_profile_lights') &&
          (l.rate === prevProfileRate || [350, 550, 650, 750].includes(l.rate))
        ) {
          return { ...l, rate: nextProfileRate };
        }
        return l;
      });

      updatedWoodwork = this.pricingService.calcWoodworkScope(
        {
          ...updatedWoodwork,
          rooms: updatedRooms,
          extras: {
            ...updatedWoodwork.extras,
            profileLightsRate: nextProfileRate,
            indirectProfileLightsRate: nextProfileRate,
            addonLines: updatedAddonLines,
          },
        },
        this.currentAccessoryTotal()
      );
    }

    this.projectService.updateProject(proj.id, {
      tier: newTier,
      ...(updatedWoodwork ? { woodworkScope: updatedWoodwork } : {}),
    });
    if (proj.falseCeilingScope && (!proj.falseCeilingScope.quality || proj.falseCeilingScope.quality === prevTier)) {
      this.onCeilingQualityChange(newTier);
    }
  }

  onCeilingQualityChange(newTier: ProjectTier): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;
    const prevTier = fc.quality || this.project()?.tier || 'Standard';
    const prevRates = CEILING_TIER_RATES[prevTier] ?? CEILING_TIER_RATES['Standard'];
    const nextRates = CEILING_TIER_RATES[newTier] ?? CEILING_TIER_RATES['Standard'];

    const updatedRooms = fc.rooms.map(r => {
      if (r.rate === prevRates.gypsumRate || [60, 65, 75, 95].includes(r.rate)) {
        const nextRoom = { ...r, rate: nextRates.gypsumRate };
        return this.pricingService.calcCeilingRoom(nextRoom, nextRates.gypsumRate);
      }
      return r;
    });

    const updatedAddons = (fc.addonLines || this.pricingService.buildDefaultCeilingAddonLines(fc)).map(l => {
      if (l.kind === 'fc_electrical_material' && (l.rate === prevRates.electricalMaterialRate || [23, 25, 30, 40, 70].includes(l.rate))) {
        return { ...l, rate: nextRates.electricalMaterialRate };
      }
      if (l.kind === 'fc_painting' && (l.rate === prevRates.paintingRate || [28, 32, 35, 38].includes(l.rate))) {
        return { ...l, rate: nextRates.paintingRate };
      }
      if (l.kind === 'fc_walls_painting' && (l.rate === prevRates.wallsSingleCoatRate || [24, 26, 32].includes(l.rate))) {
        return { ...l, rate: nextRates.wallsSingleCoatRate };
      }
      if (l.kind === 'fc_wallpaper' && (l.rate === prevRates.wallpaperRate || [120, 150, 220, 280].includes(l.rate))) {
        return { ...l, rate: nextRates.wallpaperRate };
      }
      if (l.kind === 'fc_electrician' && [0, 25, 30, 40, 70].includes(l.rate)) {
        return { ...l, rate: nextRates.electricChargesPerSft };
      }
      if (l.kind === 'fc_floor_protection' && [0, 8, 22].includes(l.rate)) {
        return { ...l, rate: nextRates.floorProtectionPerSft };
      }
      return l;
    });

    const recalculated = this.pricingService.calcCeilingScope({
      ...fc,
      quality: newTier,
      ratePerSft: nextRates.gypsumRate,
      electricalMaterialRate: nextRates.electricalMaterialRate,
      paintingRate: nextRates.paintingRate,
      wallpaperRate: nextRates.wallpaperRate,
      rooms: updatedRooms,
      addonLines: updatedAddons,
    });
    this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
  }

  onItemProductChange(group: WoodworkUnitGroup, item: WoodworkLineItem): void {
    const trimmed = (item.product || '').trim();
    const isKnownSuggestion = this.productSuggestions.some(s => s.toLowerCase() === trimmed.toLowerCase());
    if (!isKnownSuggestion) return;

    const quality = this.getItemQuality(item);
    const hingeBrand = isFrameAndShutterProduct(trimmed) ? getEffectiveHingeBrand(item) : 'Hettich';
    if (!isFrameAndShutterProduct(trimmed)) {
      item.hingeBrand = undefined;
    }
    const resolved = this.resolveQualityFinish(trimmed, item.finish, quality, hingeBrand);
    if (resolved) {
      const discountPct = this.defaultDiscountPercent();
      item.finish = resolved.finish;
      item.baseRate = resolved.rate;
      item.netRate = Math.round((resolved.rate * (1 - discountPct / 100)) / 10) * 10;
      item.unitType = resolved.unit;
      item.hinges = resolved.hinges;
      item.rateOverride = undefined;
      this.recalcLineItem(item);
      this.onWoodworkChanged();
    }
  }

  onItemQualityChange(group: WoodworkUnitGroup, item: WoodworkLineItem, newQuality: ProjectTier): void {
    const discountPct = this.defaultDiscountPercent();
    item.quality = newQuality;
    const hingeBrand = isFrameAndShutterProduct(item.product) ? getEffectiveHingeBrand(item) : 'Hettich';
    const resolved = this.resolveQualityFinish(item.product, item.finish, newQuality, hingeBrand);
    if (resolved) {
      item.finish = resolved.finish;
      item.baseRate = resolved.rate;
      item.unitType = resolved.unit;
      item.netRate = Math.round((resolved.rate * (1 - discountPct / 100)) / 10) * 10;
      item.rateOverride = undefined;
      this.recalcLineItem(item);
    }
    this.onWoodworkChanged();
  }

  onItemFinishChange(group: WoodworkUnitGroup, item: WoodworkLineItem, newFinish: string): void {
    const discountPct = this.defaultDiscountPercent();
    const matched = this.getFinishOptionsForItem(item).find(o => o.finish === newFinish);
    if (!matched) {
      item.finish = newFinish;
      this.onWoodworkChanged();
      return;
    }
    item.quality = this.getItemQuality(item);
    item.finish = matched.finish;
    item.baseRate = matched.rate;
    item.netRate = Math.round((matched.rate * (1 - discountPct / 100)) / 10) * 10;
    item.unitType = matched.unit;
    if (isFrameAndShutterProduct(item.product)) {
      if (item.hingeBrand === 'Salice') {
        item.hinges = true;
      } else {
        item.hinges = matched.hinges;
      }
    } else {
      item.hinges = matched.hinges;
    }
    item.rateOverride = undefined;
    this.recalcLineItem(item);
    this.onWoodworkChanged();
  }

  onItemHingeBrandChange(group: WoodworkUnitGroup, item: WoodworkLineItem, brand: HingeBrand): void {
    const discountPct = this.defaultDiscountPercent();
    const prevBrand = getEffectiveHingeBrand(item);
    item.hingeBrand = brand;
    item.hinges = true;

    const quality = this.getItemQuality(item);
    const resolved = this.resolveQualityFinish(item.product, item.finish, quality, brand);
    if (resolved && resolved.finish.toLowerCase() === (item.finish || '').trim().toLowerCase()) {
      item.baseRate = resolved.rate;
    } else if (prevBrand !== brand) {
      const delta = brand === 'Salice'
        ? HINGE_HARDWARE_RATES.Salice.shutterRateDelta
        : -HINGE_HARDWARE_RATES.Salice.shutterRateDelta;
      item.baseRate = Math.max(0, (item.baseRate || 0) + delta);
    }

    item.netRate = Math.round((item.baseRate * (1 - discountPct / 100)) / 10) * 10;
    item.rateOverride = undefined;
    this.recalcLineItem(item);
    this.onWoodworkChanged();
  }

  onLineItemDimensionChange(item: WoodworkLineItem): void {
    this.recalcLineItem(item);
    this.onWoodworkChanged();
  }

  onLineItemRateChange(group: WoodworkUnitGroup, item: WoodworkLineItem): void {
    const discountPct = this.defaultDiscountPercent();
    if (isFrameAndShutterProduct(item.product)) {
      if (isSaliceRateEnding(item.baseRate)) {
        item.hingeBrand = 'Salice';
        item.hinges = true;
      } else if (Math.round(item.baseRate || 0) % 100 === 80) {
        item.hingeBrand = 'Hettich';
      }
    }
    item.netRate = Math.round((item.baseRate * (1 - discountPct / 100)) / 10) * 10;
    item.rateOverride = undefined;
    this.recalcLineItem(item);
    this.onWoodworkChanged();
  }

  onLineItemNetRateChange(item: WoodworkLineItem): void {
    item.rateOverride = item.netRate;
    this.recalcLineItem(item);
    this.onWoodworkChanged();
  }

  recalcLineItem(item: WoodworkLineItem): void {
    const w = item.width || 0;
    const h = item.height || 0;
    const ded = item.deduction || 0;
    item.area = (item.unitType === 'nos' || item.unitType === 'set')
      ? Math.max(0, h)
      : Math.max(0, (w * h) - ded);
    item.standardPrice = item.area * (item.baseRate || 0);
    item.discountedPrice = item.area * (item.netRate || 0);
  }

  private currentAccessoryTotal(): number {
    return this.project()?.scopes?.accessories ? (this.accessoryScope()?.total || 0) : 0;
  }

  onWoodworkChanged(): void {
    const ww = this.woodworkScope();
    if (!ww) return;

    const recalculated = this.pricingService.calcWoodworkScope(
      ww,
      this.currentAccessoryTotal()
    );
    this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
  }

  applyStandardWoodworkExtras(): void {
    const ww = this.woodworkScope();
    if (!ww) return;

    const customLines = (ww.extras.addonLines || []).filter(l => l.kind === 'custom');
    const standardLines = this.pricingService.buildDefaultWoodworkAddonLines(
      {
        ...MODULAR_EXTRAS_DEFAULTS,
        hettichHingesTotal: 0,
        accessoriesTotal: this.currentAccessoryTotal(),
      },
      this.currentAccessoryTotal()
    );

    const updatedWW = this.pricingService.calcWoodworkScope(
      {
        ...ww,
        extras: {
          ...MODULAR_EXTRAS_DEFAULTS,
          hettichHingesLocked: false,
          hettichHingesTotal: 0,
          accessoriesTotal: this.currentAccessoryTotal(),
          addonLines: [...standardLines, ...customLines],
        },
      },
      this.currentAccessoryTotal()
    );
    this.projectService.updateProject(this.projectId(), { woodworkScope: updatedWW });
  }

  getProfileLightOptions(kind?: string): string[] {
    const base = ['17mm', '10mm', '8mm'];
    return kind === 'ww_profile_lights' ? [...base, 'Neon Light'] : base;
  }

  onAddonThicknessChange(scopeKind: 'WOODWORK' | 'CEILING', line: AddonLineItem, value: string): void {
    line.thickness = value || undefined;
    this.onAddonLineChange(scopeKind, line);
  }

  onAddonLabelBlur(scopeKind: 'WOODWORK' | 'CEILING'): void {
    if (scopeKind === 'WOODWORK') this.onWoodworkChanged();
    else this.onFalseCeilingChanged();
  }

  onAddonLineChange(scopeKind: 'WOODWORK' | 'CEILING', line: AddonLineItem): void {
    if (scopeKind === 'WOODWORK') {
      const ww = this.woodworkScope();
      if (!ww) return;
      if (line.kind === 'ww_hinges') {
        ww.extras.hettichHingesLocked = false;
      }
      this.onWoodworkChanged();
    } else {
      this.onFalseCeilingChanged();
    }
  }

  addAddonLine(scopeKind: 'WOODWORK' | 'CEILING'): void {
    const newLine: AddonLineItem = {
      id: `addon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: 'Custom Add-on',
      qty: 0,
      length: 0,
      width: 0,
      rft: 0,
      rate: 0,
      total: 0,
      requireMeasure: false,
      kind: 'custom',
    };

    if (scopeKind === 'WOODWORK') {
      const ww = this.woodworkScope();
      if (!ww) return;
      const existing = ww.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(ww.extras, this.currentAccessoryTotal());
      const recalculated = this.pricingService.calcWoodworkScope(
        { ...ww, extras: { ...ww.extras, addonLines: [...existing, newLine] } },
        this.currentAccessoryTotal()
      );
      this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
    } else {
      const fc = this.falseCeilingScope();
      if (!fc) return;
      const existing = fc.addonLines ?? this.pricingService.buildDefaultCeilingAddonLines(fc);
      const recalculated = this.pricingService.calcCeilingScope({
        ...fc,
        addonLines: [...existing, newLine],
      });
      this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
    }
  }

  deleteAddonLine(scopeKind: 'WOODWORK' | 'CEILING', index: number): void {
    if (scopeKind === 'WOODWORK') {
      const ww = this.woodworkScope();
      if (!ww) return;
      const existing = ww.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(ww.extras, this.currentAccessoryTotal());
      const updated = existing.filter((_, idx) => idx !== index);
      const recalculated = this.pricingService.calcWoodworkScope(
        { ...ww, extras: { ...ww.extras, addonLines: updated } },
        this.currentAccessoryTotal()
      );
      this.projectService.updateProject(this.projectId(), { woodworkScope: recalculated });
    } else {
      const fc = this.falseCeilingScope();
      if (!fc) return;
      const existing = fc.addonLines ?? this.pricingService.buildDefaultCeilingAddonLines(fc);
      const updated = existing.filter((_, idx) => idx !== index);
      const recalculated = this.pricingService.calcCeilingScope({
        ...fc,
        addonLines: updated,
      });
      this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
    }
  }

  // ── False Ceiling Actions ──────────────────────────────────────────────────

  toggleFalseCeilingScope(): void {
    const p = this.project();
    if (!p) return;
    const nextState = !(p.scopes?.falseCeiling ?? false);
    this.projectService.updateProject(p.id, {
      scopes: {
        woodwork: p.scopes?.woodwork ?? true,
        accessories: p.scopes?.accessories ?? false,
        falseCeiling: nextState,
      },
    });
  }

  enableFalseCeilingScope(): void {
    const p = this.project();
    if (!p) return;
    if (!p.scopes?.falseCeiling) {
      this.projectService.updateProject(p.id, {
        scopes: {
          woodwork: p.scopes?.woodwork ?? true,
          accessories: p.scopes?.accessories ?? false,
          falseCeiling: true,
        },
      });
    }
    this.openAddCeilingModal();
  }

  applyStandardCeilingCharges(): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;
    const customLines = (fc.addonLines || []).filter(l => l.kind === 'custom');
    const standardLines = this.pricingService.buildDefaultCeilingAddonLines({
      ...fc,
      electricianCharges: FALSE_CEILING_RATES.electricianCharges,
      floorProtection: FALSE_CEILING_RATES.floorProtection,
      transportation: FALSE_CEILING_RATES.transportation,
    });
    const recalculated = this.pricingService.calcCeilingScope({
      ...fc,
      electricianCharges: FALSE_CEILING_RATES.electricianCharges,
      floorProtection: FALSE_CEILING_RATES.floorProtection,
      transportation: FALSE_CEILING_RATES.transportation,
      addonLines: [...standardLines, ...customLines],
    });
    const p = this.project();
    this.projectService.updateProject(this.projectId(), {
      falseCeilingScope: recalculated,
      scopes: {
        woodwork: p?.scopes?.woodwork ?? true,
        accessories: p?.scopes?.accessories ?? false,
        falseCeiling: true,
      },
    });
  }

  openAddCeilingModal(): void {
    this.newCeilingRoomNameInput = '';
    this.isAddCeilingModalOpen.set(true);
  }

  closeAddCeilingModal(): void {
    this.isAddCeilingModalOpen.set(false);
  }

  confirmAddCeilingRoom(name?: string): void {
    const rName = (name || this.newCeilingRoomNameInput).trim();
    if (!rName) return;

    const fc = this.falseCeilingScope();
    if (!fc) return;

    const newRoom: FalseCeilingRoom = {
      id: `fc-${Date.now()}`,
      roomName: rName,
      length: 14,
      width: 12,
      grossArea: 168,
      wastagePercent: 10,
      billableSft: 180,
      rftLength: 0,
      rftWidth: 0,
      rft: 0,
      manualAdjustmentSft: 0,
      rate: fc.ratePerSft || 65,
      total: 180 * (fc.ratePerSft || 65),
    };

    const updatedRooms = [...fc.rooms, newRoom];
    const recalculated = this.pricingService.calcCeilingScope({ ...fc, rooms: updatedRooms });
    const p = this.project();
    this.projectService.updateProject(this.projectId(), {
      falseCeilingScope: recalculated,
      scopes: {
        woodwork: p?.scopes?.woodwork ?? true,
        accessories: p?.scopes?.accessories ?? false,
        falseCeiling: true,
      },
    });
    this.closeAddCeilingModal();
  }

  addFalseCeilingRoom(): void {
    this.openAddCeilingModal();
  }

  deleteFalseCeilingRoom(index: number): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;
    const updatedRooms = fc.rooms.filter((_, idx) => idx !== index);
    const recalculated = this.pricingService.calcCeilingScope({ ...fc, rooms: updatedRooms });
    this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
  }

  fillCeilingPerimeterRft(room: FalseCeilingRoom): void {
    room.rftLength = room.length || 0;
    room.rftWidth = room.width || 0;
    room.rft = Math.round(2 * ((room.length || 0) + (room.width || 0)));
    this.onCeilingDimensionChange(room);
  }

  onCeilingRftDimensionChange(room: FalseCeilingRoom): void {
    room.rft = Math.round(2 * ((room.rftLength || 0) + (room.rftWidth || 0)) * 100) / 100;
    this.onCeilingDimensionChange(room);
  }

  onCeilingDimensionChange(room: FalseCeilingRoom): void {
    const gross = (room.length || 0) * (room.width || 0);
    room.grossArea = gross;
    room.billableSft = this.pricingService.calcCeilingBillableSft(room.length, room.width);
    const effectiveSft = room.billableSft + (room.rft || 0) + (room.manualAdjustmentSft || 0);
    room.total = effectiveSft * (room.rate || 65);
    this.onFalseCeilingChanged();
  }

  onFalseCeilingChanged(): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;

    const recalculated = this.pricingService.calcCeilingScope(fc);
    this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
  }

  // ── Accessories Actions ────────────────────────────────────────────────────

  toggleAccessoriesScope(): void {
    const p = this.project();
    if (!p) return;
    const nextState = !(p.scopes?.accessories ?? false);
    const accTotal = nextState ? (this.accessoryScope()?.total || 0) : 0;
    const updates: Partial<Project> = {
      scopes: {
        woodwork: p.scopes?.woodwork ?? true,
        falseCeiling: p.scopes?.falseCeiling ?? false,
        accessories: nextState,
      },
    };
    const ww = this.woodworkScope();
    if (ww) {
      updates.woodworkScope = this.pricingService.calcWoodworkScope(ww, accTotal);
    }
    this.projectService.updateProject(p.id, updates);
  }

  openAddAccessoryModal(): void {
    this.newAccessoryName = '';
    this.newAccessoryDesc = '';
    this.newAccessoryRate = 2500;
    this.newAccessoryQty = 1;
    this.isAddCustomAccessoryModalOpen.set(true);
  }

  closeAddAccessoryModal(): void {
    this.isAddCustomAccessoryModalOpen.set(false);
  }

  confirmAddCustomAccessory(): void {
    const name = this.newAccessoryName.trim();
    if (!name) return;

    const acc = this.accessoryScope();
    if (!acc) return;

    const newItem: AccessoryItem = {
      id: `acc-${Date.now()}`,
      name,
      description: this.newAccessoryDesc.trim() || 'Custom hardware accessory',
      rate: this.newAccessoryRate || 1000,
      quantity: this.newAccessoryQty || 1,
      total: (this.newAccessoryRate || 1000) * (this.newAccessoryQty || 1),
    };

    this.commitAccessoriesUpdate([...acc.items, newItem]);
    this.closeAddAccessoryModal();
  }

  incrementAccessory(item: AccessoryItem): void {
    item.quantity = (item.quantity || 0) + 1;
    this.onAccessoryChanged();
  }

  decrementAccessory(item: AccessoryItem): void {
    if ((item.quantity || 0) > 0) {
      item.quantity = (item.quantity || 0) - 1;
      this.onAccessoryChanged();
    }
  }

  deleteAccessoryItem(index: number): void {
    const acc = this.accessoryScope();
    if (!acc) return;
    this.commitAccessoriesUpdate(acc.items.filter((_, idx) => idx !== index));
  }

  clearAllAccessories(): void {
    const acc = this.accessoryScope();
    if (!acc) return;
    this.commitAccessoriesUpdate(acc.items.map(i => ({ ...i, quantity: 0, total: 0 })));
  }

  onAccessoryChanged(): void {
    const acc = this.accessoryScope();
    if (!acc) return;
    this.commitAccessoriesUpdate(acc.items);
  }

  private commitAccessoriesUpdate(items: AccessoryItem[]): void {
    const recalculated = this.pricingService.calcAccessoriesScope({ items });
    const hasSelected = recalculated.items.some(i => (i.quantity || 0) > 0);
    const p = this.project();
    const updates: Partial<Project> = {
      accessoryScope: recalculated,
      scopes: {
        woodwork: p?.scopes?.woodwork ?? true,
        falseCeiling: p?.scopes?.falseCeiling ?? false,
        accessories: hasSelected,
      },
    };
    const ww = this.woodworkScope();
    if (ww) {
      updates.woodworkScope = this.pricingService.calcWoodworkScope(ww, hasSelected ? recalculated.total : 0);
    }
    this.projectService.updateProject(this.projectId(), updates);
  }

  // ── Payment Schedule Actions ───────────────────────────────────────────────

  onPaymentScheduleChanged(): void {
    const sched = this.paymentSchedule();
    this.projectService.updateProject(this.projectId(), { paymentSchedule: sched });
  }

  addPaymentMilestone(): void {
    const sched = this.paymentSchedule();
    const next: PaymentMilestone = {
      id: `ms-${Date.now()}`,
      label: 'Custom Payment Milestone',
      amount: 0,
      notes: 'Payable upon completion',
    };
    this.projectService.updateProject(this.projectId(), { paymentSchedule: [...sched, next] });
  }

  deletePaymentMilestone(index: number): void {
    const sched = this.paymentSchedule().filter((_, idx) => idx !== index);
    this.projectService.updateProject(this.projectId(), { paymentSchedule: sched });
  }

  autoBalanceMilestones(): void {
    const grand = Math.round(this.combinedTotals().combinedGrandTotal);
    const sched = this.paymentSchedule().map(m => ({ ...m }));
    if (!sched.length) return;

    if (grand <= 0) {
      sched.forEach(m => { m.amount = 0; });
      this.projectService.updateProject(this.projectId(), { paymentSchedule: sched });
      return;
    }

    if (grand < 150000) {
      let running = 0;
      sched.forEach((m, idx) => {
        if (idx === sched.length - 1) {
          m.amount = Math.max(0, grand - running);
        } else {
          const share = m.percentage ? m.percentage / 100 : (1 / sched.length);
          const amt = Math.round(grand * share);
          m.amount = Math.min(amt, grand - running);
          running += m.amount;
        }
      });
      this.projectService.updateProject(this.projectId(), { paymentSchedule: sched });
      return;
    }

    // Standard high-value projects (reproduces exact ₹22,47,384 demo milestone balance)
    const fixedToken = sched.find(m => m.isToken || m.label.toLowerCase().includes('token'));
    const tokenAmt = fixedToken?.amount || 50000;
    const handoverAmt = 50000;

    sched.forEach(m => {
      if (m.isToken || m.label.toLowerCase().includes('token')) {
        m.amount = tokenAmt;
      } else if (m.label.toLowerCase().includes('handover')) {
        m.amount = handoverAmt;
      } else if (m.label.toLowerCase().includes('2d')) {
        m.amount = Math.round(grand * 0.10);
      } else if (m.label.toLowerCase().includes('dispatch')) {
        m.amount = Math.round(grand * 0.25);
      } else if (m.label.toLowerCase().includes('pre-shutters')) {
        m.amount = Math.round(grand * 0.10);
      }
    });

    const prodMilestone = sched.find(m => m.label.toLowerCase().includes('production')) ?? sched[sched.length - 1];
    const sumOther = sched.filter(x => x.id !== prodMilestone.id).reduce((s, x) => s + (x.amount || 0), 0);
    prodMilestone.amount = Math.max(0, grand - sumOther);

    this.projectService.updateProject(this.projectId(), { paymentSchedule: sched });
  }

  // ── Client Details Drawer ──────────────────────────────────────────────────

  openClientPanel(): void {
    const c = this.project()?.client;
    this.clientName = c?.name ?? '';
    this.clientPhone = c?.phone ?? '';
    this.clientEmail = c?.email ?? '';
    this.clientAddress = c?.address ?? '';
    this.clientValidUntil = this.project()?.validUntil ?? '2026-12-31';
    this.uiState.openClientPanel();
  }

  saveClient(): void {
    if (!this.clientName.trim()) return;
    this.projectService.updateProject(this.projectId(), {
      client: {
        name: this.clientName.trim(),
        phone: this.clientPhone.trim(),
        email: this.clientEmail.trim(),
        address: this.clientAddress.trim(),
        designerName: 'LA ITALIYA Design Studio',
      },
      validUntil: this.clientValidUntil,
    });
    this.uiState.closeClientPanel();
  }

  loadDemoData(): void {
    const demo = createDemoQuotation();
    const accTotal = demo.scopes?.accessories ? (demo.accessoryScope?.total || 0) : 0;
    const ww = demo.woodworkScope
      ? {
        ...demo.woodworkScope,
        extras: {
          ...demo.woodworkScope.extras,
          indirectProfileLightsSeeded: true,
          addonLines: this.pricingService.buildDefaultWoodworkAddonLines(demo.woodworkScope.extras, accTotal),
        },
      }
      : undefined;
    const fc = demo.falseCeilingScope
      ? {
        ...demo.falseCeilingScope,
        extendedAddonsSeeded: true,
        addonLines: this.pricingService.buildDefaultCeilingAddonLines(demo.falseCeilingScope),
      }
      : undefined;

    this.projectService.updateProject(this.projectId(), {
      name: demo.name,
      client: demo.client,
      quotationNumber: demo.quotationNumber,
      scopes: { ...demo.scopes! },
      falseCeilingScope: fc,
      woodworkScope: ww,
      accessoryScope: demo.accessoryScope,
      paymentSchedule: demo.paymentSchedule,
    });
    const settingPct = this.defaultDiscountPercent();
    if (settingPct !== 25) {
      this.projectService.applyGlobalDiscountToAllProjects(settingPct);
    }
    if (ww?.rooms.length) {
      this.selectWoodworkRoom(ww.rooms[0].id);
    }
  }

  goToPreview(): void {
    this.router.navigate(['/preview', this.projectId()]);
  }

  private ensureProjectScopes(): void {
    let p = this.project();
    if (!p) {
      const demo = this.projectService.loadDemoProject();
      this.projectId.set(demo.id);
      p = demo;
    }

    const settingPct = this.defaultDiscountPercent();
    if (p.woodworkScope) {
      const hasGroupOverrides = p.woodworkScope.rooms.some(rm => rm.groups.some(g => g.discountPercent !== undefined));
      const scopeDiffers = (p.woodworkScope.discountPercent ?? 25) !== settingPct;
      if (hasGroupOverrides || scopeDiffers) {
        this.projectService.applyGlobalDiscountToAllProjects(settingPct);
        p = this.project() ?? p;
      }
    }

    if (p.id === 'demo-la-italiya-01') {
      if (!p.woodworkScope || !p.falseCeilingScope || !p.accessoryScope) {
        const demo = createDemoQuotation();
        this.projectService.updateProject(p.id, {
          woodworkScope: p.woodworkScope || demo.woodworkScope,
          falseCeilingScope: p.falseCeilingScope || demo.falseCeilingScope,
          accessoryScope: p.accessoryScope || demo.accessoryScope,
          paymentSchedule: p.paymentSchedule || demo.paymentSchedule,
          scopes: p.scopes || { falseCeiling: true, woodwork: true, accessories: true },
        });
        p = this.project() ?? p;
      }
      this.ensureAddonLines(p);
      return;
    }

    if (!p.woodworkScope || !p.falseCeilingScope || !p.accessoryScope) {
      const defaultExtras = createEmptyWoodworkExtras(p.tier);
      const emptyWoodwork = this.pricingService.calcWoodworkScope(
        {
          discountPercent: this.defaultDiscountPercent(),
          rooms: (p.rooms || []).map((r, idx) => ({
            id: `ww-rm-${idx}`,
            name: r.name,
            groups: [],
            subtotalStandard: 0,
            subtotalDiscounted: 0,
          })),
          extras: defaultExtras,
        },
        0
      );
      const emptyCeiling = this.pricingService.calcCeilingScope(createEmptyFalseCeilingScope([], p.tier));
      const emptyAccessories = createEmptyAccessoryScope();

      this.projectService.updateProject(p.id, {
        woodworkScope: p.woodworkScope || emptyWoodwork,
        falseCeilingScope: p.falseCeilingScope || emptyCeiling,
        accessoryScope: p.accessoryScope || emptyAccessories,
        paymentSchedule: p.paymentSchedule || STANDARD_PAYMENT_SCHEDULE.map(m => ({ ...m, amount: 0 })),
        scopes: p.scopes || { falseCeiling: false, woodwork: true, accessories: false },
      });
      p = this.project() ?? p;
    }
    this.ensureAddonLines(p);
  }

  private ensureAddonLines(project: Project): void {
    const updates: Partial<Project> = {};
    const ww = project.woodworkScope;
    if (ww) {
      if (!ww.extras?.addonLines) {
        const accTotal = project.scopes?.accessories ? (project.accessoryScope?.total || 0) : 0;
        updates.woodworkScope = {
          ...ww,
          extras: {
            ...ww.extras,
            indirectProfileLightsSeeded: true,
            addonLines: this.pricingService.buildDefaultWoodworkAddonLines(ww.extras, accTotal),
          },
        };
      } else if (!ww.extras.indirectProfileLightsSeeded) {
        const existingLines = ww.extras.addonLines.map(line =>
          line.kind === 'ww_profile_lights' && line.label === 'Direct Profile Lights'
            ? { ...line, label: 'Direct Profile Lighting' }
            : line
        );
        if (!existingLines.some(l => l.kind === 'ww_indirect_profile_lights')) {
          const indirectRate = ww.extras.indirectProfileLightsRate ?? 550;
          const indirectRft = ww.extras.indirectProfileLightsRft || 0;
          const indirectLine: AddonLineItem = {
            id: 'ww-addon-indirect-profile-lights',
            label: 'Indirect Profile Lighting',
            qty: 0,
            length: 0,
            rft: indirectRft,
            rate: indirectRate,
            total: indirectRft * indirectRate,
            requireMeasure: true,
            kind: 'ww_indirect_profile_lights',
            note: 'RFT / Length × Rate',
          };
          const directIdx = existingLines.findIndex(l => l.kind === 'ww_profile_lights');
          const lowerIdx = existingLines.findIndex(l => l.kind === 'ww_lower_electrical');
          const insertIdx = directIdx >= 0 ? directIdx + 1 : (lowerIdx >= 0 ? lowerIdx : existingLines.length);
          existingLines.splice(insertIdx, 0, indirectLine);
        }
        updates.woodworkScope = {
          ...ww,
          extras: {
            ...ww.extras,
            indirectProfileLightsSeeded: true,
            addonLines: existingLines,
          },
        };
      }
    }
    const fc = project.falseCeilingScope;
    if (fc) {
      if (!fc.addonLines) {
        updates.falseCeilingScope = {
          ...fc,
          extendedAddonsSeeded: true,
          addonLines: this.pricingService.buildDefaultCeilingAddonLines(fc),
        };
      } else if (!fc.extendedAddonsSeeded) {
        const fcLines = [...fc.addonLines];
        if (!fcLines.some(l => l.kind === 'fc_light_points')) {
          const lightPtsLine: AddonLineItem = {
            id: 'fc-addon-light-points',
            label: 'Light Points',
            qty: 0,
            length: 0,
            width: 0,
            rft: 0,
            rate: 0,
            total: 0,
            requireMeasure: false,
            kind: 'fc_light_points',
            note: 'Default amount or Qty / Length × Width / RFT × Rate',
          };
          const profIdx = fcLines.findIndex(l => l.kind === 'fc_profile_lights');
          fcLines.splice(profIdx >= 0 ? profIdx + 1 : 0, 0, lightPtsLine);
        }
        const extraDefaults: Array<{ id: string; label: string; kind: 'fc_ac_copper_wiring' | 'fc_fire_sprinklers' | 'fc_smoke_alarms'; note: string }> = [
          { id: 'fc-addon-ac-copper', label: 'AC Copper Wiring', kind: 'fc_ac_copper_wiring', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
          { id: 'fc-addon-fire-sprinklers', label: 'Fire Sprinklers', kind: 'fc_fire_sprinklers', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
          { id: 'fc-addon-smoke-alarms', label: 'Smoke Alarms', kind: 'fc_smoke_alarms', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
        ];
        for (const extra of extraDefaults) {
          if (!fcLines.some(l => l.kind === extra.kind)) {
            fcLines.push({
              id: extra.id,
              label: extra.label,
              qty: 0,
              length: 0,
              width: 0,
              rft: 0,
              rate: 0,
              total: 0,
              requireMeasure: false,
              kind: extra.kind,
              note: extra.note,
            });
          }
        }
        updates.falseCeilingScope = {
          ...fc,
          extendedAddonsSeeded: true,
          addonLines: fcLines,
        };
      }
    }
    if (Object.keys(updates).length) {
      this.projectService.updateProject(project.id, updates);
    }
  }
}
