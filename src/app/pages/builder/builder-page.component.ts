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
  AddonLineItem, HingeBrand, BuilderScopeTab
} from '../../models';
import { getRoomIcon } from '../../shared/room-category-map';
import {
  RATE_CARD, UNIT_GROUP_PRESETS, QUICK_UNIT_CATEGORIES, FALSE_CEILING_RATES, FALSE_CEILING_ROOM_OPTIONS,
  MODULAR_EXTRAS_DEFAULTS, STANDARD_PAYMENT_SCHEDULE, createDemoQuotation,
  createEmptyFalseCeilingScope, createEmptyAccessoryScope, createEmptyAppliancesScope,
  createEmptyOthersScope, createEmptyWoodworkScope, createEmptyWoodworkExtras,
  UnitGroupPreset, QUALITY_TIERS, ResolvedFinishOption,
  CEILING_TIER_RATES, DECOR_FINISH_TIERS, HINGE_HARDWARE_RATES, WOODWORK_PRODUCT_SUGGESTIONS,
  MODULAR_PRODUCT_OPTIONS, MANUAL_WORKS_PRODUCT_OPTIONS,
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
                <th class="py-2.5 px-2 w-32"
                    title="Default lump-sum amount when Qty is 0, or per-unit rate when entered">Default / Rate (₹)</th>
                <th class="py-2.5 px-3 w-28 text-right">Price (₹)</th>
                <th class="py-2.5 px-2 w-8"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-100">
              @for (line of lines; track line.id; let idx = $index) {
                <tr [attr.data-reorder-list]="getAddonReorderListKey(scopeKind)"
                    [attr.data-reorder-idx]="idx"
                    [class]="getRowDragClass(getAddonReorderListKey(scopeKind), idx, 'hover:bg-amber-50/30 transition-colors')">
                  <td class="py-2.5 px-2.5">
                    <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: getAddonReorderListKey(scopeKind), idx: idx, count: lines.length, label: line.label }" />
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
                      <span class="text-[10px] text-stone-400 block">
                        Default Qty: {{ billableSft }} (Billable Sft + Rft)
                        @if (line.qtyOverridden) {
                          <button type="button" (click)="resetCeilingAddonQty(line)"
                                  class="ml-1.5 text-amber-800 hover:text-amber-950 font-semibold underline">
                            Reset
                          </button>
                        }
                      </span>
                    } @else if (line.note) {
                      <span class="text-[10px] text-stone-400 block">{{ line.note }}</span>
                    }
                  </td>
                  <td class="py-2.5 px-2">
                    <input type="number" step="1" min="0" [(ngModel)]="line.qty" (ngModelChange)="onAddonLineChange(scopeKind, line, 'qty')"
                           class="w-full text-xs px-1.5 py-1 rounded border border-stone-200 bg-white" />
                  </td>
                  <td class="py-2.5 px-2">
                    <input type="number" step="10" min="0" [(ngModel)]="line.rate" (ngModelChange)="onAddonLineChange(scopeKind, line, 'rate')"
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
                <td colspan="6" class="p-2.5">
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

          <button (click)="setActiveScope('MANUAL_WORKS')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'MANUAL_WORKS' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="Sliders" [size]="13" />
            <span>Manual Works</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded-full"
                  [class]="activeScope() === 'MANUAL_WORKS' ? 'bg-amber-400 text-stone-900 font-extrabold' : 'bg-stone-200 text-stone-600'">
              {{ manualWorksScope()?.rooms?.length || 0 }} spaces
            </span>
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

          <button (click)="setActiveScope('APPLIANCES')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'APPLIANCES' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="ChefHat" [size]="13" />
            <span>Appliances</span>
            @if (project()?.scopes?.appliances || selectedAppliancesCount() > 0) {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full"
                    [class]="activeScope() === 'APPLIANCES' ? 'bg-amber-400 text-stone-900 font-extrabold' : 'bg-stone-200 text-stone-600'">
                {{ selectedAppliancesCount() }} selected
              </span>
            } @else {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-stone-200/80 text-stone-500">
                Not selected
              </span>
            }
          </button>

          <button (click)="setActiveScope('OTHERS')"
                  [class]="'px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ' +
                    (activeScope() === 'OTHERS' ? 'scope-tab-active' : 'scope-tab-inactive')">
            <app-icon name="Sparkles" [size]="13" />
            <span>Others</span>
            @if (project()?.scopes?.others || selectedOthersCount() > 0) {
              <span class="text-[10px] px-1.5 py-0.5 rounded-full"
                    [class]="activeScope() === 'OTHERS' ? 'bg-amber-400 text-stone-900 font-extrabold' : 'bg-stone-200 text-stone-600'">
                {{ selectedOthersCount() }} selected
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

        <!-- Dual Pricing Highlight Badge -->
        <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
          <div class="hidden md:flex items-center gap-1.5 text-[11px] xl:text-xs bg-amber-50/90 border border-amber-200 px-2.5 py-1 rounded-xl whitespace-nowrap">
            <span class="text-stone-500 font-medium">Total:</span>
            @if (combinedTotals().savingsAmount > 0) {
              <span class="text-stone-500 line-through font-semibold">{{ formatCurrency(combinedTotals().combinedStandardTotal) }}</span>
              <span class="font-bold text-amber-950">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</span>
              <span class="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md">
                Save {{ formatCurrency(combinedTotals().savingsAmount) }}
              </span>
            } @else {
              <span class="font-bold text-amber-950">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</span>
            }
          </div>
        </div>
      </div>

      <!-- MAIN CONTENT BODY (Sidebar + Canvas) -->
      <div class="flex-1 flex overflow-hidden">

        <!-- ============================================================== -->
        <!-- SHARED SCOPE BUILDER: MANUAL WORKS & MODULAR WOODWORK          -->
        <!-- ============================================================== -->
        @if (activeScope() === 'MODULAR' || activeScope() === 'MANUAL_WORKS') {
          <!-- LEFT SIDEBAR: Spaces / Rooms -->
          <aside class="w-56 2xl:w-64 flex-shrink-0 bg-white border-r border-stone-200 flex flex-col overflow-hidden shadow-xs">
            <div class="px-4 py-3.5 border-b border-stone-100 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-widest text-stone-400">{{ workScopeMeta().scopeLabel }} Spaces</span>
                <p class="text-xs font-bold text-stone-800">{{ project()?.name || workScopeMeta().scopeLabel }}</p>
              </div>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                {{ activeWorkScope()?.rooms?.length || 0 }}
              </span>
            </div>

            <div class="flex-1 overflow-y-auto p-2 space-y-1">
              @for (room of activeWorkScope()?.rooms ?? []; track room.id) {
                <button
                  [class]="'w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between group ' +
                    (selectedWorkRoomId() === room.id ? 'room-btn-active shadow-sm font-semibold text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900')"
                  (click)="selectWoodworkRoom(room.id)">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span [class]="'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ' +
                      (selectedWorkRoomId() === room.id ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-500 group-hover:text-stone-800')">
                      <app-icon [name]="getRoomIcon(room.name)" [size]="14" />
                    </span>
                    <div class="min-w-0">
                      <p class="text-xs font-semibold truncate">{{ room.name }}</p>
                      <p class="text-[10px] text-stone-400">{{ room.groups.length }} unit groups</p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <p class="text-[11px] font-bold text-stone-800">{{ formatCurrency(room.subtotalDiscounted) }}</p>
                    @if (room.subtotalStandard > room.subtotalDiscounted) {
                      <p class="text-[9px] text-stone-400 line-through">{{ formatCurrency(room.subtotalStandard) }}</p>
                    }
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
                      <div class="flex items-center gap-2 mb-0.5">
                        <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">{{ workScopeMeta().scopeTag }} · {{ workScopeMeta().scopeLabel }}</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <input type="text" [(ngModel)]="selectedWoodworkRoom()!.name" (blur)="onWoodworkChanged()"
                               class="text-xl font-bold text-stone-900 tracking-tight bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-500 focus:outline-none" />
                      </div>
                      <p class="text-xs text-stone-500 mt-0.5">
                        {{ selectedWoodworkRoom()!.groups.length }} unit groups · Investment:
                        @if (selectedWoodworkRoom()!.subtotalStandard > selectedWoodworkRoom()!.subtotalDiscounted) {
                          <span class="text-stone-400 line-through mr-1">{{ formatCurrency(selectedWoodworkRoom()!.subtotalStandard) }}</span>
                          <span class="font-bold text-emerald-700">{{ formatCurrency(selectedWoodworkRoom()!.subtotalDiscounted) }}</span>
                        } @else {
                          <span class="font-bold text-stone-900">{{ formatCurrency(selectedWoodworkRoom()!.subtotalDiscounted) }}</span>
                        }
                      </p>
                    </div>
                  </div>

                  <!-- Add Unit Group Presets Dropdown & Delete Room -->
                  <div class="flex items-center gap-2 flex-wrap">
                    <select (change)="onSelectUnitPreset($event)"
                            class="text-xs font-semibold px-3 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 shadow-xs focus:ring-1 focus:ring-stone-400">
                      <option value="">+ Add Preset Group...</option>
                      @for (grp of unitPresetGroups; track grp.category) {
                        <optgroup [label]="grp.category">
                          @for (p of grp.presets; track p.id) {
                            <option [value]="p.id">{{ p.name }}</option>
                          }
                        </optgroup>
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
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                      Quick-Add Architectural Units to {{ selectedWoodworkRoom()!.name }}
                    </span>
                    <span class="text-[11px] text-stone-400 hidden sm:inline">1-Click to add standard finishes &amp; dimensions</span>
                  </div>
                  <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
                    @for (grp of unitPresetGroups; track grp.category) {
                      <div class="rounded-xl border border-stone-200/80 bg-stone-50/70 p-2.5">
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-amber-900 mb-2">
                          {{ grp.category }}
                        </span>
                        <div class="flex items-center gap-1.5 flex-wrap">
                          @for (preset of grp.presets; track preset.id) {
                            <button (click)="applyUnitPreset(selectedWoodworkRoom()!, preset)"
                                    class="px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-amber-50 hover:border-amber-300 hover:text-amber-950 text-xs font-semibold text-stone-700 transition-all flex items-center gap-1 shadow-xs">
                              <app-icon name="Plus" [size]="11" class="text-amber-700" />
                              <span>{{ preset.name }}</span>
                            </button>
                          }
                          @if (grp.category === 'Other') {
                            <button (click)="openAddCustomGroupModal()"
                                    class="px-2.5 py-1 rounded-lg border border-dashed border-stone-300 bg-white hover:border-stone-400 hover:bg-stone-100 text-xs font-semibold text-stone-600 transition-all flex items-center gap-1 shadow-xs">
                              <app-icon name="Plus" [size]="11" />
                              <span>Custom Unit</span>
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </div>
                </div>

                <!-- Unit Groups List -->
                @for (group of selectedWoodworkRoom()!.groups; track group.id; let gIdx = $index) {
                  <div [attr.data-reorder-list]="workScopeMeta().groupReorderKey"
                       [attr.data-reorder-idx]="gIdx"
                       [class]="getRowDragClass(workScopeMeta().groupReorderKey, gIdx, 'bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden transition-all')">
                    <!-- Group Header -->
                    <div class="bg-stone-50/80 px-4 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                      <div class="flex items-center gap-2 min-w-0">
                        <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: workScopeMeta().groupReorderKey, idx: gIdx, count: selectedWoodworkRoom()!.groups.length, showIndex: false, label: group.name }" />
                        <span class="w-6 h-6 rounded-lg bg-stone-200 text-stone-700 flex items-center justify-center text-xs font-bold shrink-0">{{ gIdx + 1 }}</span>
                        <input type="text" [(ngModel)]="group.name" (blur)="onWoodworkChanged()"
                               class="text-sm font-bold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-500 focus:outline-none min-w-[120px]" />
                        <span class="text-[11px] text-stone-400 shrink-0">({{ group.items.length }} items)</span>
                      </div>

                      <div class="flex flex-wrap items-center gap-3 ml-auto">
                        <div class="flex items-center gap-1.5 bg-white border border-stone-200 px-2.5 py-1 rounded-lg text-[11px]">
                          <span class="text-stone-500 font-semibold">Discount:</span>
                          <select [ngModel]="getGroupDiscount(group)"
                                  (ngModelChange)="onUnitGroupDiscountChange(group, $event)"
                                  aria-label="Section discount"
                                  class="bg-transparent font-bold text-stone-800 focus:outline-none cursor-pointer">
                            @for (pct of discountOptions; track pct) {
                              <option [ngValue]="pct">{{ pct }}%</option>
                            }
                          </select>
                        </div>

                        <div class="text-right text-xs flex items-center gap-1.5">
                          @if ((getGroupDiscount(group) > 0 && group.subtotalStandard > 0) || group.subtotalDiscounted !== group.subtotalStandard) {
                            <span class="text-[11px] text-stone-400 line-through">{{ formatCurrency(group.subtotalStandard) }}</span>
                            <span class="font-bold text-emerald-700">{{ formatCurrency(group.subtotalDiscounted) }}</span>
                          } @else {
                            <span class="font-bold text-stone-900">{{ formatCurrency(group.subtotalStandard) }}</span>
                          }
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
                            <tr [attr.data-reorder-list]="workScopeMeta().itemReorderPrefix + group.id"
                                [attr.data-reorder-idx]="iIdx"
                                [class]="getRowDragClass(workScopeMeta().itemReorderPrefix + group.id, iIdx, 'hover:bg-amber-50/30 transition-colors')">
                              <td class="py-2.5 px-1.5">
                                <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: workScopeMeta().itemReorderPrefix + group.id, idx: iIdx, count: group.items.length, label: item.product }" />
                              </td>
                              <td class="py-2.5 px-2">
                                <select [ngModel]="item.product" (ngModelChange)="onItemProductSelect(group, item, $event)"
                                        class="w-full min-w-[145px] text-xs font-semibold text-stone-800 bg-white border border-stone-200 rounded-md px-2 py-1 focus:outline-none focus:border-amber-500">
                                  @for (pName of productDropdownOptions(); track pName) {
                                    <option [value]="pName">{{ pName }}</option>
                                  }
                                  @if (item.product && !isKnownProductOption(item.product)) {
                                    <option [value]="item.product">{{ item.product }}</option>
                                  }
                                </select>
                                @if (item.remarks) {
                                  <span class="text-[10px] text-amber-700 block truncate">{{ item.remarks }}</span>
                                }
                                <input type="text"
                                       [(ngModel)]="item.description"
                                       (blur)="onWoodworkChanged()"
                                       placeholder="Description (optional)"
                                       class="mt-1 w-full text-[10px] text-stone-500 bg-transparent border-0 border-b border-dashed border-stone-200 focus:outline-none focus:border-amber-400 placeholder-stone-300 truncate" />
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
                                <input type="number" step="0.1" min="0" [(ngModel)]="item.width" (ngModelChange)="onLineItemDimensionChange(group, item)"
                                       class="w-full min-w-[52px] text-xs px-1.5 py-1 text-center tabular-nums rounded border border-stone-200 bg-white focus:border-stone-400 focus:outline-none" />
                              </td>
                              <td class="py-2.5 px-1">
                                <input type="number" step="0.1" min="0" [(ngModel)]="item.height" (ngModelChange)="onLineItemDimensionChange(group, item)"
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
                                  @if (item.hinges) {
                                    <select [ngModel]="getEffectiveHingeBrandForItem(item)"
                                            (ngModelChange)="onItemHingeBrandChange(group, item, $event)"
                                            [disabled]="getItemQuality(item) === 'Luxury'"
                                            class="w-[68px] text-[10px] font-bold text-amber-950 bg-amber-50 border border-amber-300 rounded px-1 py-0.5 focus:ring-1 focus:ring-amber-500"
                                            title="Hardware brand: Hettich (₹120/sft) or Salice (-₹40 rate, ₹160/sft)">
                                      <option value="Hettich" [disabled]="getItemQuality(item) === 'Luxury'">Hettich</option>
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
                      <app-icon [name]="isManualWorkTab() ? 'Sliders' : 'Layers'" [size]="22" />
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
                      <h3 class="text-sm font-bold text-stone-900">{{ workScopeMeta().extrasTitle }}</h3>
                      <p class="text-xs text-stone-500 mt-0.5">
                        Price = Entered Qty × Rate · Uses Default Amount when no Qty is entered
                      </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      @if ((activeWorkScope()?.extrasTotal || 0) === 0) {
                        <button (click)="applyStandardWoodworkExtras()"
                                class="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-800/30 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-colors">
                          + Load Standard Extras
                        </button>
                      }
                      <span class="text-xs font-bold px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-stone-700">
                        Total Extras: {{ formatCurrency(activeWorkScope()?.extrasTotal || 0) }}
                      </span>
                    </div>
                  </div>

                  <ng-container *ngTemplateOutlet="addonLinesTable; context: { $implicit: activeWorkScope()?.extras?.addonLines ?? [], scopeKind: workScopeMeta().addonScopeKind, billableSft: 0 }" />
                </div>



              </div>
            } @else {
              <div class="max-w-md mx-auto my-16 text-center bg-white p-8 rounded-2xl border border-stone-200/90 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-amber-50 text-amber-900 border border-amber-200 flex items-center justify-center mx-auto mb-3">
                  <app-icon [name]="isManualWorkTab() ? 'Sliders' : 'Layers'" [size]="24" />
                </div>
                <h3 class="text-base font-bold text-stone-900 mb-1">No Space Selected</h3>
                <p class="text-xs text-stone-500 mb-4">Select a room from the left sidebar or add a new space to start configuring {{ workScopeMeta().scopeLabel.toLowerCase() }} units.</p>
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
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">Scope 1 of 6</span>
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
                  <h2 class="text-xl font-bold text-stone-900 tracking-tight">False Ceiling</h2>
                </div>

                <div class="flex items-center gap-3">
                  <div class="text-right">
                    <span class="text-xs text-stone-500 block">Ceiling Total</span>
                    @if (project()?.scopes?.falseCeiling) {
                      @if ((falseCeilingScope()?.discountPercent ?? 0) > 0 && (falseCeilingScope()?.grandTotalStandard ?? 0) > (falseCeilingScope()?.grandTotal ?? 0)) {
                        <div class="flex items-baseline justify-end gap-1.5">
                          <span class="text-xs text-stone-400 line-through">{{ formatCurrency(falseCeilingScope()!.grandTotalStandard!) }}</span>
                          <span class="text-lg font-extrabold text-emerald-700">{{ formatCurrency(falseCeilingScope()!.grandTotal) }}</span>
                        </div>
                      } @else {
                        <span class="text-lg font-extrabold text-stone-900">{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</span>
                      }
                    } @else {
                      <span class="text-lg font-extrabold text-stone-900">Not Selected</span>
                    }
                  </div>
                </div>
              </div>

              @if (!project()?.scopes?.falseCeiling && (falseCeilingScope()?.rooms?.length || 0) === 0) {
                <div class="bg-white rounded-2xl p-8 border border-dashed border-stone-300 text-center">
                  <div class="w-12 h-12 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto mb-3">
                    <app-icon name="Grid" [size]="22" />
                  </div>
                  <h3 class="text-sm font-bold text-stone-900">False Ceiling is Not Selected for This Project</h3>
                  <p class="text-xs text-stone-500 mt-1 mb-4 max-w-md mx-auto">
                    New quotations start without False Ceiling so totals reflect modular woodwork only. Click "+ Add Room" in the table below or enable False Ceiling here if your client wants ceiling work.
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
                <div class="bg-stone-50/80 px-5 py-3.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                  <div class="flex items-center gap-3 flex-wrap">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-stone-700">Room-wise Ceiling Dimensions</h3>
                    <span class="text-xs font-semibold text-stone-500">
                      Total Billable Sft: <strong class="text-stone-900">{{ falseCeilingScope()?.totalBillableSft || 0 }} sft</strong>
                    </span>
                    <span class="text-xs font-semibold text-stone-500">
                      Total Billable Rft: <strong class="text-stone-900">{{ getCeilingTotalBillableRft() }} rft</strong>
                    </span>
                  </div>

                  <div class="flex flex-wrap items-center gap-3 ml-auto">
                    <div class="flex items-center gap-1.5 bg-white border border-stone-200 px-2.5 py-1 rounded-lg text-[11px]">
                      <span class="text-stone-500 font-semibold">Discount:</span>
                      <select [ngModel]="falseCeilingScope()?.discountPercent ?? 0"
                              (ngModelChange)="onFalseCeilingDiscountChange($event)"
                              aria-label="False ceiling discount"
                              class="bg-transparent font-bold text-stone-800 focus:outline-none cursor-pointer">
                        @for (pct of ceilingDiscountOptions; track pct) {
                          <option [ngValue]="pct">{{ pct }}%</option>
                        }
                      </select>
                    </div>

                    <div class="text-right text-xs flex items-center gap-1.5">
                      @if ((falseCeilingScope()?.discountPercent ?? 0) > 0 && (falseCeilingScope()?.roomsTotalStandard ?? falseCeilingScope()?.roomsTotal ?? 0) > 0) {
                        <span class="text-[11px] text-stone-400 line-through">{{ formatCurrency(falseCeilingScope()!.roomsTotalStandard ?? falseCeilingScope()!.roomsTotal) }}</span>
                        <span class="font-bold text-emerald-700">{{ formatCurrency(falseCeilingScope()!.roomsTotalDiscounted ?? falseCeilingScope()!.roomsTotal) }}</span>
                      } @else {
                        <span class="font-bold text-stone-900">{{ formatCurrency(falseCeilingScope()?.roomsTotal ?? 0) }}</span>
                      }
                    </div>
                  </div>
                </div>

                <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs text-stone-700 builder-num-table">
                    <thead class="bg-stone-100/70 text-[10px] uppercase font-bold text-stone-500 tracking-wider border-b border-stone-200 whitespace-nowrap">
                      <tr>
                        <th class="py-2.5 px-2 w-12">#</th>
                        <th class="py-2.5 px-2 w-[160px]">Room Name</th>
                        <th class="py-2.5 px-2 w-[180px]">Description</th>
                        <th class="py-2.5 px-1.5">Length (ft)</th>
                        <th class="py-2.5 px-1.5">Width (ft)</th>
                        <th class="py-2.5 px-1.5">Area</th>
                        <th class="py-2.5 px-1.5">Billable (+10%)</th>
                        <th class="py-2.5 px-1.5" title="Length (ft) for Total RFT calculation (RFT Length × RFT Width × Iterations)">RFT Length (ft)</th>
                        <th class="py-2.5 px-1.5" title="Width (ft) for Total RFT calculation (RFT Length × RFT Width × Iterations)">RFT Width (ft)</th>
                        <th class="py-2.5 px-1.5" title="Number of iterations (Total RFT = RFT Length × RFT Width × Iterations)">Iterations</th>
                        <th class="py-2.5 px-1.5">Total RFT</th>
                        <th class="py-2.5 px-1.5">Rate (₹)</th>
                        <th class="py-2.5 px-2 text-right">Total Amount (₹)</th>
                        <th class="py-2.5 px-1.5 w-7"></th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-stone-100">
                      @for (room of falseCeilingScope()?.rooms ?? []; track room.id; let idx = $index) {
                        <tr [attr.data-reorder-list]="'ceilingRooms'"
                            [attr.data-reorder-idx]="idx"
                            [class]="getRowDragClass('ceilingRooms', idx, 'hover:bg-amber-50/30 transition-colors')">
                          <td class="py-2.5 px-2">
                            <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: 'ceilingRooms', idx: idx, count: falseCeilingScope()!.rooms.length, label: room.roomName }" />
                          </td>
                          <td class="py-2.5 px-2 w-[160px]">
                            <input type="text" [(ngModel)]="room.roomName" (blur)="onFalseCeilingChanged()"
                                   aria-label="Room Name"
                                   class="w-[148px] text-xs font-semibold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-400 focus:outline-none" />
                          </td>
                          <td class="py-2.5 px-2 w-[180px]">
                            <input type="text" [(ngModel)]="room.description" (blur)="onFalseCeilingChanged()"
                                   placeholder="e.g. Gypsum, L-shape ceiling..."
                                   aria-label="Description"
                                   class="w-[168px] text-xs text-stone-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-stone-400 focus:outline-none" />
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.length" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full min-w-[54px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white tabular-nums" />
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.width" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full min-w-[54px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white tabular-nums" />
                          </td>
                          <td class="py-2.5 px-1.5 font-mono text-stone-500 whitespace-nowrap">
                            {{ room.grossArea }}
                          </td>
                          <td class="py-2.5 px-1.5 font-mono font-bold text-stone-900 whitespace-nowrap">
                            {{ room.billableSft }}
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.rftLength" (ngModelChange)="onCeilingRftDimensionChange(room)"
                                   placeholder="0"
                                   class="w-full min-w-[58px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white tabular-nums" />
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" step="0.5" min="0" [(ngModel)]="room.rftWidth" (ngModelChange)="onCeilingRftDimensionChange(room)"
                                   placeholder="0"
                                   class="w-full min-w-[58px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white tabular-nums" />
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" step="1" min="0" [(ngModel)]="room.rft" (ngModelChange)="onCeilingRftDimensionChange(room)"
                                   placeholder="0" aria-label="Iterations"
                                   class="w-full min-w-[54px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white tabular-nums" />
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" step="0.5" min="0"
                                   [ngModel]="getCeilingRoomTotalRft(room)"
                                   (ngModelChange)="onCeilingTotalRftChange(room, $event)"
                                   class="w-full min-w-[54px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white text-amber-900 font-semibold tabular-nums"
                                   placeholder="0" title="Total RFT included in Total Amount" />
                          </td>
                          <td class="py-2.5 px-1.5">
                            <input type="number" min="0" [(ngModel)]="room.rate" (ngModelChange)="onCeilingDimensionChange(room)"
                                   class="w-full min-w-[52px] text-xs px-1.5 py-1 rounded border border-stone-200 bg-white tabular-nums" />
                          </td>
                          <td class="py-2.5 px-2 text-right font-bold text-stone-900 whitespace-nowrap tabular-nums">
                            {{ formatCurrency(room.total) }}
                          </td>
                          <td class="py-2.5 px-1.5 text-right">
                            <button (click)="deleteFalseCeilingRoom(idx)" class="text-stone-300 hover:text-red-600 transition-colors">
                              <app-icon name="X" [size]="13" />
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                    <tfoot>
                      <tr class="bg-stone-50/50 border-t border-stone-100">
                        <td colspan="13" class="p-2.5">
                          <button type="button" (click)="openAddCeilingModal()"
                                  class="w-full py-2 px-4 rounded-xl border border-dashed border-stone-300 bg-white hover:bg-amber-50/60 hover:border-amber-400 text-xs font-semibold text-stone-700 hover:text-amber-950 transition-colors flex items-center justify-center gap-1.5 shadow-xs">
                            <app-icon name="Plus" [size]="13" />
                            <span>Add Room</span>
                          </button>
                        </td>
                      </tr>
                    </tfoot>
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
                      Price = Entered Qty × Rate, else Default Amount ({{ getCeilingAutoAddonQty() }} = Billable Sft + Rft for auto-calculated lines)
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <div class="flex items-center gap-2 bg-white border border-stone-200 px-2.5 py-1 rounded-lg text-[11px]">
                      <span class="text-stone-600 font-semibold">Default Price</span>
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="isDefaultCeilingPriceEnabled()"
                        (click)="toggleDefaultCeilingCharges()"
                        [class]="'relative inline-flex h-4 w-8 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none ' +
                          (isDefaultCeilingPriceEnabled() ? 'bg-emerald-600' : 'bg-stone-300')"
                        title="Toggle default lump-sum technical charges">
                        <span
                          [class]="'inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ' +
                            (isDefaultCeilingPriceEnabled() ? 'translate-x-4' : 'translate-x-0.5')">
                        </span>
                      </button>
                      <span class="text-[10px] font-bold uppercase tracking-wider"
                            [class]="isDefaultCeilingPriceEnabled() ? 'text-emerald-700' : 'text-stone-400'">
                        {{ isDefaultCeilingPriceEnabled() ? 'On' : 'Off' }}
                      </span>
                    </div>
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

                <ng-container *ngTemplateOutlet="addonLinesTable; context: { $implicit: falseCeilingScope()?.addonLines ?? [], scopeKind: 'CEILING', billableSft: getCeilingAutoAddonQty() }" />
              </div>

            </div>
          </main>
        }

        <!-- ============================================================== -->
        <!-- SCOPE 3: ACCESSORIES BUILDER                                   -->
        <!-- ============================================================== -->
        <!-- ============================================================== -->
        <!-- SCOPES 4–6: CATALOG CARD BUILDER (ACCESSORIES / APPLIANCES / OTHERS) -->
        <!-- ============================================================== -->
        @if (activeCatalogMeta(); as catMeta) {
          <main #canvasScroll class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5" style="background:#FAF8F5">
            <div class="max-w-[1380px] mx-auto space-y-5">

              <!-- Catalog Scope Header -->
              <div class="bg-white rounded-2xl p-5 border border-stone-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-[10px] font-bold uppercase tracking-widest text-amber-900">{{ catMeta.scopeTag }}</span>
                    @if (catMeta.autoFlowsText) {
                      <span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold">{{ catMeta.autoFlowsText }}</span>
                    } @else {
                      <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">Added to Quote Total</span>
                    }
                    <button (click)="toggleActiveCatalogScope()"
                            [class]="'text-[11px] px-2.5 py-0.5 rounded-full font-bold border transition-colors ' +
                              (activeCatalogEnabled()
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-stone-100 text-stone-600 border-stone-300 hover:bg-stone-200')">
                      {{ activeCatalogEnabled() ? '✓ Included (' + activeCatalogSelectedCount() + ' selected)' : 'Not Selected (₹0)' }}
                    </button>
                  </div>
                  <h2 class="text-xl font-bold text-stone-900 tracking-tight">{{ catMeta.title }}</h2>
                  <p class="text-xs text-stone-500 mt-0.5">
                    {{ catMeta.subtitle }}
                  </p>
                </div>

                <div class="flex items-center gap-3">
                  <div class="flex items-center gap-1.5 bg-white border border-stone-200 px-2.5 py-1 rounded-lg text-[11px]">
                    <span class="text-stone-500 font-semibold">Discount:</span>
                    <select [ngModel]="activeCatalogScope()?.discountPercent ?? 0"
                            (ngModelChange)="onCatalogDiscountChange($event)"
                            aria-label="Catalog discount"
                            class="bg-transparent border-0 font-bold text-stone-700 focus:ring-0 cursor-pointer text-[11px] pr-1">
                      <option [value]="0">0%</option>
                      <option [value]="5">5%</option>
                      <option [value]="10">10%</option>
                      <option [value]="15">15%</option>
                      <option [value]="20">20%</option>
                      <option [value]="25">25%</option>
                    </select>
                  </div>
                  <div class="text-right">
                    <span class="text-xs text-stone-500 block">{{ catMeta.totalLabel }}</span>
                    <span class="text-xl font-extrabold text-stone-900">
                      {{ activeCatalogEnabled() ? formatCurrency(activeCatalogScope()?.total || 0) : '₹0' }}
                    </span>
                  </div>
                  @if (activeCatalogSelectedCount() > 0) {
                    <button (click)="clearAllCatalogItems()"
                            class="px-3 py-2 rounded-xl text-xs font-semibold border border-stone-300 text-stone-600 bg-white hover:bg-stone-50 transition-colors">
                      Clear ({{ activeCatalogSelectedCount() }})
                    </button>
                  }
                  <button (click)="openAddCatalogItemModal()"
                          class="px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-800/30 text-amber-900 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 transition-colors shadow-xs">
                    <app-icon name="Plus" [size]="13" />
                    <span>Add Item</span>
                  </button>
                </div>
              </div>

              <!-- Catalog Cards Grid -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                @for (item of activeCatalogScope()?.items ?? []; track item.id; let idx = $index) {
                  <div [attr.data-reorder-list]="catMeta.listKey"
                       [attr.data-reorder-idx]="idx"
                       [class]="getRowDragClass(catMeta.listKey, idx, 'bg-white rounded-2xl p-5 border shadow-xs flex items-center justify-between gap-4 transition-all ' +
                         (item.quantity > 0 ? 'border-amber-400 ring-1 ring-amber-200/70' : 'border-stone-200/90'))">
                    <div class="flex items-center gap-3 min-w-0">
                      <ng-container *ngTemplateOutlet="rowReorderCell; context: { listKey: catMeta.listKey, idx: idx, count: activeCatalogScope()!.items.length, showIndex: false, label: item.name }" />
                      <div [class]="'w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm border shrink-0 ' +
                        (item.quantity > 0 ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-amber-50 text-amber-900 border-amber-200/60')">
                        <app-icon [name]="catMeta.icon" [size]="20" />
                      </div>
                      <div class="min-w-0">
                        <h4 class="font-bold text-stone-900 text-sm truncate">{{ item.name }}</h4>
                        @if (item.brand || item.model) {
                          <p class="text-[10px] text-amber-700 font-semibold truncate">
                            {{item.brand}}{{(item.brand && item.model) ? ' · ' : ''}}{{item.model}}
                          </p>
                        }
                        <p class="text-xs text-stone-500 mt-0.5 leading-snug">{{ item.description }}</p>
                        <p class="text-xs font-bold text-amber-900 mt-1">₹{{ item.rate.toLocaleString('en-IN') }} / unit</p>
                      </div>
                    </div>

                    <!-- Quantity Stepper & Delete -->
                    <div class="text-right shrink-0">
                      <div class="flex items-center justify-end gap-1.5">
                        <div class="flex items-center border border-stone-300 rounded-xl overflow-hidden bg-white shadow-xs">
                          <button (click)="decrementCatalogItem(item)" class="px-2.5 py-1 text-stone-600 hover:bg-stone-100 text-sm font-bold">-</button>
                          <input type="number" min="0" [(ngModel)]="item.quantity" (ngModelChange)="onCatalogItemsChanged()"
                                 class="w-12 text-center text-xs font-bold border-x border-stone-200 py-1 focus:outline-none" />
                          <button (click)="incrementCatalogItem(item)" class="px-2.5 py-1 text-stone-600 hover:bg-stone-100 text-sm font-bold">+</button>
                        </div>
                        <button (click)="openEditCatalogItemModal(item)"
                                class="text-stone-300 hover:text-blue-500 p-1 transition-colors"
                                title="Edit item">
                          <app-icon name="Edit2" [size]="13" />
                        </button>
                        <button (click)="deleteCatalogItem(idx)"
                                class="text-stone-300 hover:text-red-600 p-1 transition-colors"
                                title="Remove item from list">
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
        <!-- SCOPE 7: PAYMENT SCHEDULE & CONSOLIDATED SUMMARY               -->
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

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                  <!-- False Ceiling Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 1</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">False Ceiling Work</h4>
                    @if (project()?.scopes?.falseCeiling) {
                      <div class="space-y-1 text-xs">
                        <div class="flex justify-between text-stone-500">
                          <span>Area:</span>
                          <span>{{ falseCeilingScope()?.totalBillableSft }} sft</span>
                        </div>
                        @if ((falseCeilingScope()?.discountPercent ?? 0) > 0 && (falseCeilingScope()?.grandTotalStandard ?? 0) > (falseCeilingScope()?.grandTotal ?? 0)) {
                          <div class="flex justify-between text-stone-500">
                            <span>Standard:</span>
                            <span class="line-through">{{ formatCurrency(falseCeilingScope()!.grandTotalStandard!) }}</span>
                          </div>
                          <div class="flex justify-between font-bold text-emerald-700 text-sm">
                            <span>Discounted:</span>
                            <span>{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</span>
                          </div>
                        } @else {
                          <div class="flex justify-between font-bold text-stone-900 text-sm">
                            <span>Ceiling Total:</span>
                            <span>{{ formatCurrency(falseCeilingScope()?.grandTotal || 0) }}</span>
                          </div>
                        }
                      </div>
                    } @else {
                      <p class="text-xs text-stone-500 italic">Not selected for this project</p>
                      <button (click)="setActiveScope('FALSE_CEILING')" class="text-[11px] font-bold text-amber-900 underline mt-1.5">
                        Configure False Ceiling →
                      </button>
                    }
                  </div>

                  <!-- Manual Works Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 2</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Manual Works</h4>
                    <div class="space-y-1 text-xs">
                      @if ((manualWorksScope()?.savingsTotal || 0) > 0) {
                        <div class="flex justify-between text-stone-500">
                          <span>Standard:</span>
                          <span class="line-through">{{ formatCurrency(manualWorksScope()?.grandTotalStandard || 0) }}</span>
                        </div>
                        <div class="flex justify-between font-bold text-emerald-700 text-sm">
                          <span>Discounted:</span>
                          <span>{{ formatCurrency(manualWorksScope()?.grandTotalDiscounted || 0) }}</span>
                        </div>
                      } @else {
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Total:</span>
                          <span>{{ formatCurrency(manualWorksScope()?.grandTotalDiscounted || 0) }}</span>
                        </div>
                      }
                      <button (click)="setActiveScope('MANUAL_WORKS')" class="text-[11px] font-bold text-amber-900 underline mt-1">
                        Edit Manual Works →
                      </button>
                    </div>
                  </div>

                  <!-- Modular Scope Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 3</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Modular Woodwork</h4>
                    <div class="space-y-1 text-xs">
                      @if ((woodworkScope()?.savingsTotal || 0) > 0) {
                        <div class="flex justify-between text-stone-500">
                          <span>Standard:</span>
                          <span class="line-through">{{ formatCurrency(woodworkScope()?.grandTotalStandard || 0) }}</span>
                        </div>
                        <div class="flex justify-between font-bold text-emerald-700 text-sm">
                          <span>Discounted:</span>
                          <span>{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</span>
                        </div>
                      } @else {
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Total:</span>
                          <span>{{ formatCurrency(woodworkScope()?.grandTotalDiscounted || 0) }}</span>
                        </div>
                      }
                      <button (click)="setActiveScope('MODULAR')" class="text-[11px] font-bold text-amber-900 underline mt-1">
                        Edit Modular Woodwork →
                      </button>
                    </div>
                  </div>

                  <!-- Accessories Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 4</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Accessories</h4>
                    @if (project()?.scopes?.accessories && (accessoryScope()?.total || 0) > 0) {
                      <div class="space-y-1 text-xs">
                        <div class="flex justify-between text-stone-500">
                          <span>Items:</span>
                          <span>{{ selectedAccessoryCount() }} selected</span>
                        </div>
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Total:</span>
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

                  <!-- Appliances Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 5</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Appliances</h4>
                    @if (project()?.scopes?.appliances && (appliancesScope()?.total || 0) > 0) {
                      <div class="space-y-1 text-xs">
                        <div class="flex justify-between text-stone-500">
                          <span>Items:</span>
                          <span>{{ selectedAppliancesCount() }} selected</span>
                        </div>
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Total:</span>
                          <span>{{ formatCurrency(appliancesScope()?.total || 0) }}</span>
                        </div>
                      </div>
                    } @else {
                      <p class="text-xs text-stone-500 italic">No appliances selected</p>
                      <button (click)="setActiveScope('APPLIANCES')" class="text-[11px] font-bold text-amber-900 underline mt-1.5">
                        Browse Appliances →
                      </button>
                    }
                  </div>

                  <!-- Others Card -->
                  <div class="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <span class="text-[10px] uppercase font-bold text-stone-500">Scope 6</span>
                    <h4 class="font-bold text-stone-900 text-sm mb-2">Others</h4>
                    @if (project()?.scopes?.others && (othersScope()?.total || 0) > 0) {
                      <div class="space-y-1 text-xs">
                        <div class="flex justify-between text-stone-500">
                          <span>Items:</span>
                          <span>{{ selectedOthersCount() }} selected</span>
                        </div>
                        <div class="flex justify-between font-bold text-stone-900 text-sm">
                          <span>Total:</span>
                          <span>{{ formatCurrency(othersScope()?.total || 0) }}</span>
                        </div>
                      </div>
                    } @else {
                      <p class="text-xs text-stone-500 italic">No other items selected</p>
                      <button (click)="setActiveScope('OTHERS')" class="text-[11px] font-bold text-amber-900 underline mt-1.5">
                        Browse Other Items →
                      </button>
                    }
                  </div>
                </div>

                <!-- Combined Totals Banner -->
                <div class="p-5 rounded-2xl bg-stone-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p class="text-xs text-stone-400">Total Investment Value</p>
                    <p class="text-2xl font-extrabold text-amber-400 mt-0.5">{{ formatCurrency(combinedTotals().combinedGrandTotal) }}</p>
                    @if (combinedTotals().savingsAmount > 0) {
                      <p class="text-xs text-stone-300 mt-1">Standard Price: <span class="line-through text-stone-400">{{ formatCurrency(combinedTotals().combinedStandardTotal) }}</span></p>
                    }
                  </div>
                  <div class="text-left sm:text-right">
                    @if (combinedTotals().savingsAmount > 0) {
                      <span class="inline-block px-3 py-1 bg-emerald-900/60 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-lg mb-1">
                        Total Savings: {{ formatCurrency(combinedTotals().savingsAmount) }}
                      </span>
                    }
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
          <div class="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <div>
                <h3 class="text-base font-bold text-stone-900">Add Ceiling Room</h3>
                <p class="text-[11px] text-stone-500 mt-0.5">Select one or more rooms to include in Room-wise Ceiling Dimensions.</p>
              </div>
              <button (click)="closeAddCeilingModal()" class="text-stone-400 hover:text-stone-700">
                <app-icon name="X" [size]="16" />
              </button>
            </div>

            <div class="mb-4">
              <div class="flex items-center justify-between mb-2">
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Select Rooms ({{ selectedCeilingRoomNames().length }} selected)
                </label>
                <div class="flex items-center gap-2 text-[11px] font-semibold">
                  <button type="button" (click)="selectAllCeilingRooms()" class="text-amber-900 hover:underline">Select All</button>
                  <span class="text-stone-300">|</span>
                  <button type="button" (click)="clearCeilingRoomSelection()" class="text-stone-500 hover:text-stone-800 hover:underline">Clear</button>
                </div>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                @for (opt of ceilingRoomOptions; track opt) {
                  <label [class]="'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors select-none ' +
                    (isCeilingRoomSelected(opt)
                      ? 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100')">
                    <input type="checkbox"
                           [checked]="isCeilingRoomSelected(opt)"
                           (change)="toggleCeilingRoomOption(opt)"
                           class="rounded text-amber-900 focus:ring-amber-800 cursor-pointer shrink-0" />
                    <span class="truncate">{{ opt }}</span>
                  </label>
                }
              </div>
            </div>

            <div class="mb-5">
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Or Enter Custom Name</label>
              <input type="text" [(ngModel)]="newCeilingRoomNameInput" (keydown.enter)="confirmAddCeilingRooms()"
                     placeholder="e.g. Home Theatre, Study Room"
                     class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
            </div>

            <div class="flex justify-end gap-2">
              <button (click)="closeAddCeilingModal()" class="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-200 text-stone-600 hover:bg-stone-50">Cancel</button>
              <button (click)="confirmAddCeilingRooms()"
                      [disabled]="selectedCeilingRoomNames().length === 0 && !newCeilingRoomNameInput.trim() && (falseCeilingScope()?.rooms?.length || 0) === 0"
                      class="px-4 py-2 rounded-xl text-xs font-semibold text-white btn-gold disabled:opacity-40 flex items-center gap-1.5">
                <app-icon name="Plus" [size]="13" />
                <span>Add Room</span>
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

      <!-- Add Custom Catalog Item Modal (Accessories / Appliances / Others) -->
      @if (isAddCustomAccessoryModalOpen()) {
        <div class="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4" (click)="closeAddAccessoryModal()">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 class="text-base font-bold text-stone-900">{{ editingCatalogItemId() ? 'Edit Item' : addCatalogModalMeta().modalTitle }}</h3>
              <button (click)="closeAddAccessoryModal()" class="text-stone-400 hover:text-stone-700">
                <app-icon name="X" [size]="16" />
              </button>
            </div>

            <div class="space-y-3 mb-5">
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Item Name</label>
                <input type="text" [(ngModel)]="newAccessoryName"
                       [placeholder]="addCatalogModalMeta().namePlaceholder"
                       class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Brand</label>
                  <input type="text" [(ngModel)]="newAccessoryBrand"
                         placeholder="e.g. Hettich, Hafele"
                         class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Model</label>
                  <input type="text" [(ngModel)]="newAccessoryModel"
                         placeholder="e.g. OrgaTray 590"
                         class="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">Description / Spec</label>
                <input type="text" [(ngModel)]="newAccessoryDesc"
                       [placeholder]="addCatalogModalMeta().descPlaceholder"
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
                {{ editingCatalogItemId() ? 'Save Changes' : addCatalogModalMeta().submitLabel }}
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
  readonly unitPresetGroups = QUICK_UNIT_CATEGORIES.map(category => ({
    category,
    presets: UNIT_GROUP_PRESETS.filter(p => p.category === category),
  }));
  readonly discountOptions = [0, 5, 10, 15, 20, 25, 30];
  readonly ceilingDiscountOptions = [0, 1, 2, 3, 4, 5];
  readonly qualityTiers = computed(() => [
    ...QUALITY_TIERS,
    ...(this.settingsService.settings().customQualityTiers ?? []),
  ]);
  readonly productSuggestions = WOODWORK_PRODUCT_SUGGESTIONS;
  readonly modularProductOptions = MODULAR_PRODUCT_OPTIONS;
  readonly manualWorksProductOptions = MANUAL_WORKS_PRODUCT_OPTIONS;
  readonly productDropdownOptions = computed(() =>
    this.isManualWorkTab() ? this.manualWorksProductOptions : this.modularProductOptions
  );

  projectId = signal<string>('');
  activeScope = signal<BuilderScopeTab>('FALSE_CEILING');
  selectedWoodworkRoomId = signal<string | null>(null);
  selectedManualWorkRoomId = signal<string | null>(null);

  readonly catalogConfigs: Record<'ACCESSORIES' | 'APPLIANCES' | 'OTHERS', {
    scopeProp: 'accessoryScope' | 'appliancesScope' | 'othersScope';
    enabledFlag: 'accessories' | 'appliances' | 'others';
    scopeTag: string;
    autoFlowsText?: string;
    title: string;
    subtitle: string;
    totalLabel: string;
    modalTitle: string;
    namePlaceholder: string;
    descPlaceholder: string;
    defaultDesc: string;
    submitLabel: string;
    listKey: 'accessories' | 'appliances' | 'others';
    icon: string;
  }> = {
    ACCESSORIES: {
      scopeProp: 'accessoryScope',
      enabledFlag: 'accessories',
      scopeTag: 'Scope 4 of 6',
      title: 'Accessories',
      subtitle: 'Select pullouts, tandems, cutlery trays, and appliance shutters. Set quantity above 0 to include in your quotation.',
      totalLabel: 'Accessories Total',
      modalTitle: 'Add Hardware / Accessory',
      namePlaceholder: 'e.g. Magic Corner, Wine Glass Rack',
      descPlaceholder: 'e.g. SS304 Soft-close mechanism',
      defaultDesc: 'Custom hardware accessory',
      submitLabel: 'Add to Accessories',
      listKey: 'accessories',
      icon: 'Package',
    },
    APPLIANCES: {
      scopeProp: 'appliancesScope',
      enabledFlag: 'appliances',
      scopeTag: 'Scope 5 of 6',
      title: 'Appliances',
      subtitle: 'Select built-in hobs, chimneys, ovens, microwaves, and appliances. Set quantity above 0 to include in your quotation.',
      totalLabel: 'Appliances Total',
      modalTitle: 'Add Appliance Item',
      namePlaceholder: 'e.g. Wine Cooler, Built-in Coffee Machine',
      descPlaceholder: 'e.g. Bosch Series 8 Stainless Steel',
      defaultDesc: 'Custom appliance',
      submitLabel: 'Add to Appliances',
      listKey: 'appliances',
      icon: 'ChefHat',
    },
    OTHERS: {
      scopeProp: 'othersScope',
      enabledFlag: 'others',
      scopeTag: 'Scope 6 of 6',
      title: 'Other Works & Bought-out Items',
      subtitle: 'Select countertops, sinks, glass partitions, or custom site items. Set quantity above 0 to include in your quotation.',
      totalLabel: 'Others Total',
      modalTitle: 'Add Other Item',
      namePlaceholder: 'e.g. Curtain Motorization, Vanity Mirror',
      descPlaceholder: 'e.g. Supply & installation',
      defaultDesc: 'Custom miscellaneous item',
      submitLabel: 'Add to Others',
      listKey: 'others',
      icon: 'Sparkles',
    },
  };
  addCatalogModalScope = signal<'ACCESSORIES' | 'APPLIANCES' | 'OTHERS'>('ACCESSORIES');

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

  getAddonReorderListKey(scopeKind: 'WOODWORK' | 'MANUAL_WORKS' | 'CEILING'): string {
    if (scopeKind === 'CEILING') return 'ceilingAddons';
    return scopeKind === 'MANUAL_WORKS' ? 'manualWorksAddons' : 'woodworkAddons';
  }

  private applyWorkSectionReorder(
    tab: 'MODULAR' | 'MANUAL_WORKS',
    kind: 'GROUPS' | 'ITEMS',
    fromIndex: number,
    toIndex: number,
    groupId?: string
  ): boolean {
    const scope = this.getWorkScope(tab);
    const room = this.getSelectedWorkRoom(tab);
    if (!scope || !room) return false;

    let updatedRooms: WoodworkRoom[];
    if (kind === 'GROUPS') {
      const reordered = this.moveArrayItem(room.groups, fromIndex, toIndex);
      if (reordered === room.groups) return false;
      updatedRooms = scope.rooms.map(r => (r.id === room.id ? { ...r, groups: reordered } : r));
    } else {
      let changed = false;
      updatedRooms = scope.rooms.map(r =>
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
    }

    const field = tab === 'MANUAL_WORKS' ? 'manualWorksScope' : 'woodworkScope';
    this.projectService.updateProject(this.projectId(), { [field]: { ...scope, rooms: updatedRooms } });
    return true;
  }

  private applyCatalogSectionReorder(
    kind: 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS',
    fromIndex: number,
    toIndex: number
  ): boolean {
    const scope = this.getCatalogScopeByKind(kind);
    if (!scope) return false;
    const reordered = this.moveArrayItem(scope.items, fromIndex, toIndex);
    if (reordered === scope.items) return false;
    const prop = this.catalogConfigs[kind].scopeProp;
    this.projectService.updateProject(this.projectId(), { [prop]: { ...scope, items: reordered } });
    return true;
  }

  private applySectionReorder(listKey: string, fromIndex: number, toIndex: number): boolean {
    if (listKey === 'unitGroups' || listKey === 'manualUnitGroups') {
      return this.applyWorkSectionReorder(listKey === 'manualUnitGroups' ? 'MANUAL_WORKS' : 'MODULAR', 'GROUPS', fromIndex, toIndex);
    }

    if (listKey.startsWith('unit:') || listKey.startsWith('manualUnit:')) {
      const isManual = listKey.startsWith('manualUnit:');
      const groupId = listKey.slice(isManual ? 11 : 5);
      return this.applyWorkSectionReorder(isManual ? 'MANUAL_WORKS' : 'MODULAR', 'ITEMS', fromIndex, toIndex, groupId);
    }

    if (listKey === 'woodworkAddons' || listKey === 'manualWorksAddons') {
      const tab = listKey === 'manualWorksAddons' ? 'MANUAL_WORKS' : 'MODULAR';
      const scope = this.getWorkScope(tab);
      if (!scope) return false;
      const existing = scope.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(
        scope.extras,
        tab === 'MODULAR' ? this.currentAccessoryTotal() : 0,
        tab === 'MODULAR'
      );
      const reordered = this.moveArrayItem(existing, fromIndex, toIndex);
      if (reordered === existing) return false;
      const field = tab === 'MANUAL_WORKS' ? 'manualWorksScope' : 'woodworkScope';
      this.projectService.updateProject(this.projectId(), {
        [field]: { ...scope, extras: { ...scope.extras, addonLines: reordered } },
      });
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

    if (listKey === 'accessories' || listKey === 'appliances' || listKey === 'others') {
      const kind = listKey === 'appliances' ? 'APPLIANCES' : listKey === 'others' ? 'OTHERS' : 'ACCESSORIES';
      return this.applyCatalogSectionReorder(kind, fromIndex, toIndex);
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

  readonly ceilingRoomOptions = FALSE_CEILING_ROOM_OPTIONS;
  isAddCeilingModalOpen = signal(false);
  newCeilingRoomNameInput = '';
  selectedCeilingRoomNames = signal<string[]>([]);

  isAddCustomGroupModalOpen = signal(false);
  newGroupNameInput = 'Custom Unit';

  isAddCustomAccessoryModalOpen = signal(false);
  editingCatalogItemId = signal<string | null>(null);
  newAccessoryName = '';
  newAccessoryDesc = '';
  newAccessoryRate = 2500;
  newAccessoryQty = 1;
  newAccessoryBrand = '';
  newAccessoryModel = '';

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

  manualWorksScope = computed((): WoodworkScope | undefined => {
    return this.project()?.manualWorksScope;
  });

  isManualWorkTab = computed(() => this.activeScope() === 'MANUAL_WORKS');

  activeWorkScope = computed((): WoodworkScope | undefined => {
    return this.isManualWorkTab() ? this.manualWorksScope() : this.woodworkScope();
  });

  selectedWorkRoomId = computed(() => {
    return this.isManualWorkTab() ? this.selectedManualWorkRoomId() : this.selectedWoodworkRoomId();
  });

  workScopeMeta = computed(() => {
    return this.isManualWorkTab()
      ? {
          scopeTag: 'Scope 2 of 6',
          scopeLabel: 'Manual Works',
          extrasTitle: 'Manual Works Extras & Fixed Charges',
          addonScopeKind: 'MANUAL_WORKS' as const,
          groupReorderKey: 'manualUnitGroups',
          itemReorderPrefix: 'manualUnit:',
        }
      : {
          scopeTag: 'Scope 3 of 6',
          scopeLabel: 'Modular Woodwork',
          extrasTitle: 'Modular Woodwork Extras & Fixed Charges',
          addonScopeKind: 'WOODWORK' as const,
          groupReorderKey: 'unitGroups',
          itemReorderPrefix: 'unit:',
        };
  });

  falseCeilingScope = computed((): FalseCeilingScope | undefined => {
    return this.project()?.falseCeilingScope;
  });

  accessoryScope = computed((): AccessoryScope | undefined => {
    return this.project()?.accessoryScope;
  });

  appliancesScope = computed((): AccessoryScope | undefined => {
    return this.project()?.appliancesScope;
  });

  othersScope = computed((): AccessoryScope | undefined => {
    return this.project()?.othersScope;
  });

  selectedAccessoryCount = computed((): number => {
    return (this.accessoryScope()?.items || []).filter(i => (i.quantity || 0) > 0).length;
  });

  selectedAppliancesCount = computed((): number => {
    return (this.appliancesScope()?.items || []).filter(i => (i.quantity || 0) > 0).length;
  });

  selectedOthersCount = computed((): number => {
    return (this.othersScope()?.items || []).filter(i => (i.quantity || 0) > 0).length;
  });

  activeCatalogScopeKind = computed((): 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS' | null => {
    const s = this.activeScope();
    return (s === 'ACCESSORIES' || s === 'APPLIANCES' || s === 'OTHERS') ? s : null;
  });

  activeCatalogMeta = computed(() => {
    const kind = this.activeCatalogScopeKind();
    return kind ? this.catalogConfigs[kind] : null;
  });

  addCatalogModalMeta = computed(() => this.catalogConfigs[this.addCatalogModalScope()]);

  activeCatalogScope = computed((): AccessoryScope | undefined => {
    const kind = this.activeCatalogScopeKind();
    return kind ? this.getCatalogScopeByKind(kind) : undefined;
  });

  activeCatalogEnabled = computed((): boolean => {
    const kind = this.activeCatalogScopeKind();
    const scopes = this.project()?.scopes;
    if (!kind || !scopes) return false;
    return !!scopes[this.catalogConfigs[kind].enabledFlag];
  });

  activeCatalogSelectedCount = computed((): number => {
    return (this.activeCatalogScope()?.items || []).filter(i => (i.quantity || 0) > 0).length;
  });

  paymentSchedule = computed((): PaymentMilestone[] => {
    return this.project()?.paymentSchedule || [];
  });

  selectedWoodworkRoom = computed((): WoodworkRoom | undefined => {
    return this.getSelectedWorkRoom(this.isManualWorkTab() ? 'MANUAL_WORKS' : 'MODULAR');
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
        this.ensureValidSelectedWorkRoom('MODULAR');
        this.ensureValidSelectedWorkRoom('MANUAL_WORKS');
        this.scrollCanvasToTop();
      }
    });
  }

  private getWorkScopeTab(): 'MODULAR' | 'MANUAL_WORKS' {
    return this.activeScope() === 'MANUAL_WORKS' ? 'MANUAL_WORKS' : 'MODULAR';
  }

  private getWorkScope(tab: 'MODULAR' | 'MANUAL_WORKS'): WoodworkScope | undefined {
    return tab === 'MANUAL_WORKS' ? this.manualWorksScope() : this.woodworkScope();
  }

  private getSelectedWorkRoom(tab: 'MODULAR' | 'MANUAL_WORKS'): WoodworkRoom | undefined {
    const ws = this.getWorkScope(tab);
    if (!ws || !ws.rooms.length) return undefined;
    const id = tab === 'MANUAL_WORKS' ? this.selectedManualWorkRoomId() : this.selectedWoodworkRoomId();
    return ws.rooms.find(r => r.id === id) ?? ws.rooms[0];
  }

  private setWorkRoomId(tab: 'MODULAR' | 'MANUAL_WORKS', id: string | null): void {
    if (tab === 'MANUAL_WORKS') {
      this.selectedManualWorkRoomId.set(id);
    } else {
      this.selectedWoodworkRoomId.set(id);
    }
  }

  private ensureValidSelectedWorkRoom(tab: 'MODULAR' | 'MANUAL_WORKS'): void {
    const ws = this.getWorkScope(tab);
    const currentId = tab === 'MANUAL_WORKS' ? this.selectedManualWorkRoomId() : this.selectedWoodworkRoomId();
    if (ws && ws.rooms.length) {
      if (!currentId || !ws.rooms.some(r => r.id === currentId)) {
        this.setWorkRoomId(tab, ws.rooms[0].id);
      }
    }
  }

  getDefaultWorkDiscount(tab: 'MODULAR' | 'MANUAL_WORKS' = this.getWorkScopeTab()): number {
    return 25;
  }

  getGroupDiscount(group: WoodworkUnitGroup, tab: 'MODULAR' | 'MANUAL_WORKS' = this.getWorkScopeTab()): number {
    return group.discountPercent ?? this.getDefaultWorkDiscount(tab);
  }

  private commitWorkScopeUpdate(tab: 'MODULAR' | 'MANUAL_WORKS', scope: WoodworkScope): void {
    const recalculated = this.pricingService.calcWoodworkScope(scope, 0, {
      includeAccessories: false,
      defaultGroupDiscount: this.getDefaultWorkDiscount(tab),
    });
    const field = tab === 'MANUAL_WORKS' ? 'manualWorksScope' : 'woodworkScope';
    this.projectService.updateProject(this.projectId(), { [field]: recalculated });
  }

  private getCatalogScopeByKind(kind: 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS'): AccessoryScope | undefined {
    if (kind === 'APPLIANCES') return this.appliancesScope();
    if (kind === 'OTHERS') return this.othersScope();
    return this.accessoryScope();
  }

  private buildUpdatedScopes(patch: Partial<NonNullable<Project['scopes']>>): NonNullable<Project['scopes']> {
    const cur = this.project()?.scopes;
    return {
      falseCeiling: cur?.falseCeiling ?? false,
      manualWorks: cur?.manualWorks ?? true,
      woodwork: cur?.woodwork ?? true,
      accessories: cur?.accessories ?? false,
      appliances: cur?.appliances ?? false,
      others: cur?.others ?? false,
      ...patch,
    };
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

  setActiveScope(scope: BuilderScopeTab): void {
    this.activeScope.set(scope);
    if (scope === 'MODULAR' || scope === 'MANUAL_WORKS') {
      this.ensureValidSelectedWorkRoom(scope);
    }
    this.projectService.updateProject(this.projectId(), { activeScope: scope });
    this.scrollCanvasToTop();
  }

  selectWoodworkRoom(id: string): void {
    this.setWorkRoomId(this.getWorkScopeTab(), id);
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

    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    if (!ws) return;

    const idPrefix = tab === 'MANUAL_WORKS' ? 'mw-rm' : 'ww-rm';
    const newRoom: WoodworkRoom = {
      id: `${idPrefix}-${Date.now()}`,
      name: rName,
      groups: [],
      subtotalStandard: 0,
      subtotalDiscounted: 0,
    };

    this.commitWorkScopeUpdate(tab, { ...ws, rooms: [...ws.rooms, newRoom] });
    this.setWorkRoomId(tab, newRoom.id);
    this.closeAddRoomModal();
  }

  addWoodworkRoom(): void {
    this.openAddRoomModal();
  }

  deleteSelectedWoodworkRoom(): void {
    const tab = this.getWorkScopeTab();
    const current = this.getSelectedWorkRoom(tab);
    const ws = this.getWorkScope(tab);
    if (!current || !ws) return;

    const updatedRooms = ws.rooms.filter(r => r.id !== current.id);
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
    if (updatedRooms.length) {
      this.setWorkRoomId(tab, updatedRooms[0].id);
    } else {
      this.setWorkRoomId(tab, null);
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
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    const projectTier = this.project()?.tier || 'Standard';
    const defaultDiscount = this.getDefaultWorkDiscount(tab);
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
      const netRate = this.calcDiscountedRate(baseRate, defaultDiscount);
      const standardPrice = area * baseRate;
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
        standardPrice,
        discountedPrice: this.calcDiscountedAmount(standardPrice, defaultDiscount),
        hinges: di.hinges,
        hingeBrand: isFrameAndShutterProduct(di.product) && di.hinges ? 'Hettich' : undefined,
        remarks: di.remarks,
        unitType,
      };
    });

    const newGroup: WoodworkUnitGroup = {
      id: `grp-${Date.now()}`,
      name: preset.name,
      items,
      discountPercent: defaultDiscount,
      subtotalStandard: items.reduce((s, i) => s + i.standardPrice, 0),
      subtotalDiscounted: items.reduce((s, i) => s + i.discountedPrice, 0),
    };

    if (!ws) return;
    const updatedRooms = ws.rooms.map(r => r.id === room.id ? { ...r, groups: [...r.groups, newGroup] } : r);
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
  }

  private buildDefaultWorkLineItem(
    tab: 'MODULAR' | 'MANUAL_WORKS',
    discountPct: number,
    width: number,
    height: number,
    id: string
  ): WoodworkLineItem {
    const projectTier = this.project()?.tier || 'Standard';
    const defaultProduct = tab === 'MANUAL_WORKS' ? 'Paneling' : 'Base Unit';
    const resolved = this.resolveQualityFinish(defaultProduct, 'Laminate', projectTier);
    const baseRate = resolved?.rate ?? (tab === 'MANUAL_WORKS' ? 980 : 1880);
    const area = Math.round(width * height * 100) / 100;
    const standardPrice = area * baseRate;
    return {
      id,
      product: defaultProduct,
      quality: projectTier,
      finish: resolved?.finish ?? 'Laminate',
      width,
      height,
      deduction: 0,
      area,
      baseRate,
      netRate: this.calcDiscountedRate(baseRate, discountPct),
      standardPrice,
      discountedPrice: this.calcDiscountedAmount(standardPrice, discountPct),
      hinges: resolved?.hinges ?? (tab !== 'MANUAL_WORKS'),
      unitType: resolved?.unit ?? 'sft',
    };
  }

  addBlankUnitGroup(room: WoodworkRoom, name: string): void {
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    if (!ws) return;
    const defaultDiscount = this.getDefaultWorkDiscount(tab);
    const newItem = this.buildDefaultWorkLineItem(tab, defaultDiscount, 6, 2.5, `item-${Date.now()}-0`);
    const newGroup: WoodworkUnitGroup = {
      id: `grp-${Date.now()}`,
      name,
      discountPercent: defaultDiscount,
      items: [newItem],
      subtotalStandard: newItem.standardPrice,
      subtotalDiscounted: newItem.discountedPrice,
    };
    const updatedRooms = ws.rooms.map(r => r.id === room.id ? { ...r, groups: [...r.groups, newGroup] } : r);
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
  }

  addLineItemToGroup(group: WoodworkUnitGroup): void {
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    const room = this.getSelectedWorkRoom(tab);
    if (!ws || !room) return;
    const discountPct = this.getGroupDiscount(group, tab);
    const newItem = this.buildDefaultWorkLineItem(tab, discountPct, 4, 2.5, `item-${Date.now()}`);
    const updatedRooms = ws.rooms.map(r =>
      r.id === room.id
        ? { ...r, groups: r.groups.map(g => g.id === group.id ? { ...g, items: [...g.items, newItem] } : g) }
        : r
    );
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
  }

  deleteLineItem(group: WoodworkUnitGroup, index: number): void {
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    const room = this.getSelectedWorkRoom(tab);
    if (!ws || !room) return;
    const updatedRooms = ws.rooms.map(r =>
      r.id === room.id
        ? { ...r, groups: r.groups.map(g => g.id === group.id ? { ...g, items: g.items.filter((_, idx) => idx !== index) } : g) }
        : r
    );
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
  }

  deleteUnitGroup(index: number): void {
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    const room = this.getSelectedWorkRoom(tab);
    if (!ws || !room) return;
    const updatedRooms = ws.rooms.map(r =>
      r.id === room.id
        ? { ...r, groups: r.groups.filter((_, idx) => idx !== index) }
        : r
    );
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
  }

  private calcDiscountedRate(baseRate: number, discountPct: number): number {
    const safePct = Math.max(0, Math.min(100, Number(discountPct) || 0));
    return safePct > 0
      ? Math.round(baseRate * (1 - safePct / 100) * 100) / 100
      : baseRate;
  }

  private calcDiscountedAmount(standardPrice: number, discountPct: number): number {
    const safePct = Math.max(0, Math.min(100, Number(discountPct) || 0));
    return safePct > 0
      ? Math.round(standardPrice * (1 - safePct / 100) * 100) / 100
      : standardPrice;
  }

  onUnitGroupDiscountChange(group: WoodworkUnitGroup, newDiscount: number): void {
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    const room = this.getSelectedWorkRoom(tab);
    if (!ws || !room) return;
    const discountPct = Math.max(0, Math.min(100, Number(newDiscount) || 0));
    const updatedRooms = ws.rooms.map(r =>
      r.id === room.id
        ? {
          ...r,
          groups: r.groups.map(g => {
            if (g.id !== group.id) return g;
            return {
              ...g,
              discountPercent: discountPct,
              items: g.items.map(it => {
                const baseRate = it.baseRate || 0;
                const standardPrice = it.area * baseRate;
                return {
                  ...it,
                  rateOverride: undefined,
                  netRate: this.calcDiscountedRate(baseRate, discountPct),
                  standardPrice,
                  discountedPrice: this.calcDiscountedAmount(standardPrice, discountPct),
                };
              }),
            };
          }),
        }
        : r
    );
    this.commitWorkScopeUpdate(tab, { ...ws, rooms: updatedRooms });
  }

  onFalseCeilingDiscountChange(newDiscount: number): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;
    const discountPercent = Math.max(0, Math.min(5, Number(newDiscount) || 0));
    const recalculated = this.pricingService.calcCeilingScope({
      ...fc,
      discountPercent,
    });
    this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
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

  private recalcWorkScopeForTier(
    scope: WoodworkScope,
    prevTier: ProjectTier,
    newTier: ProjectTier,
    tab: 'MODULAR' | 'MANUAL_WORKS'
  ): WoodworkScope {
    const prevProfileRate = DECOR_FINISH_TIERS.profileLights[prevTier] ?? DECOR_FINISH_TIERS.profileLights['Standard'];
    const nextProfileRate = DECOR_FINISH_TIERS.profileLights[newTier] ?? DECOR_FINISH_TIERS.profileLights['Standard'];
    const updatedRooms = scope.rooms.map(rm => ({
      ...rm,
      groups: rm.groups.map(grp => {
        const discountPct = this.getGroupDiscount(grp, tab);
        return {
          ...grp,
          items: grp.items.map(it => {
            if (it.quality && it.quality !== prevTier) return it;
            const hingeBrand = isFrameAndShutterProduct(it.product) ? getEffectiveHingeBrand(it) : 'Hettich';
            const resolved = this.resolveQualityFinish(it.product, it.finish, newTier, hingeBrand);
            if (!resolved) {
              return { ...it, quality: newTier };
            }
            const netRate = this.calcDiscountedRate(resolved.rate, discountPct);
            const standardPrice = it.area * resolved.rate;
            return {
              ...it,
              quality: newTier,
              finish: resolved.finish,
              baseRate: resolved.rate,
              netRate,
              rateOverride: undefined,
              standardPrice,
              discountedPrice: this.calcDiscountedAmount(standardPrice, discountPct),
            };
          }),
        };
      }),
    }));

    const updatedAddonLines = (scope.extras?.addonLines || []).map(l => {
      if (
        (l.kind === 'ww_profile_lights' || l.kind === 'ww_indirect_profile_lights') &&
        (l.rate === prevProfileRate || [350, 550, 650, 750].includes(l.rate))
      ) {
        return { ...l, rate: nextProfileRate };
      }
      return l;
    });

    return this.pricingService.calcWoodworkScope(
      {
        ...scope,
        rooms: updatedRooms,
        extras: {
          ...scope.extras,
          profileLightsRate: nextProfileRate,
          indirectProfileLightsRate: nextProfileRate,
          addonLines: updatedAddonLines,
        },
      },
      0,
      { includeAccessories: false, defaultGroupDiscount: this.getDefaultWorkDiscount(tab) }
    );
  }

  private tierToPdfTheme(tier: ProjectTier | undefined): 'ECONOMY' | 'STANDARD' | 'PREMIUM' | 'LUXURY' {
    const key = (tier || '').trim().toLowerCase();
    if (key === 'economy') return 'ECONOMY';
    if (key === 'premium') return 'PREMIUM';
    if (key === 'luxury') return 'LUXURY';
    return 'STANDARD';
  }

  onProjectTierChange(newTier: ProjectTier): void {
    const proj = this.project();
    if (!proj) return;
    const prevTier = proj.tier || 'Standard';
    if (prevTier === newTier) return;

    const updatedWoodwork = proj.woodworkScope
      ? this.recalcWorkScopeForTier(proj.woodworkScope, prevTier, newTier, 'MODULAR')
      : undefined;
    const updatedManualWorks = proj.manualWorksScope
      ? this.recalcWorkScopeForTier(proj.manualWorksScope, prevTier, newTier, 'MANUAL_WORKS')
      : undefined;

    const prevAutoTheme = this.tierToPdfTheme(prevTier);
    const shouldSyncPdfTheme = !proj.pdfTheme || proj.pdfTheme === prevAutoTheme;

    this.projectService.updateProject(proj.id, {
      tier: newTier,
      ...(shouldSyncPdfTheme ? { pdfTheme: this.tierToPdfTheme(newTier) } : {}),
      ...(updatedWoodwork ? { woodworkScope: updatedWoodwork } : {}),
      ...(updatedManualWorks ? { manualWorksScope: updatedManualWorks } : {}),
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

  isKnownProductOption(product: string): boolean {
    return this.productDropdownOptions().includes(product);
  }

  onItemProductSelect(group: WoodworkUnitGroup, item: WoodworkLineItem, nextProduct: string): void {
    item.product = nextProduct;
    this.onItemProductChange(group, item);
    this.onWoodworkChanged();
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
      const discountPct = this.getGroupDiscount(group);
      item.finish = resolved.finish;
      item.baseRate = resolved.rate;
      item.netRate = this.calcDiscountedRate(resolved.rate, discountPct);
      item.unitType = resolved.unit;
      item.hinges = resolved.hinges;
      item.rateOverride = undefined;
      this.recalcLineItem(item, discountPct);
      this.onWoodworkChanged();
    }
  }

  onItemQualityChange(group: WoodworkUnitGroup, item: WoodworkLineItem, newQuality: ProjectTier): void {
    const discountPct = this.getGroupDiscount(group);
    item.quality = newQuality;
    const hingeBrand = isFrameAndShutterProduct(item.product) ? getEffectiveHingeBrand(item) : 'Hettich';
    const resolved = this.resolveQualityFinish(item.product, item.finish, newQuality, hingeBrand);
    if (resolved) {
      item.finish = resolved.finish;
      item.baseRate = resolved.rate;
      item.unitType = resolved.unit;
      item.netRate = this.calcDiscountedRate(resolved.rate, discountPct);
      item.rateOverride = undefined;
      this.recalcLineItem(item, discountPct);
    }
    this.onWoodworkChanged();
  }

  onItemFinishChange(group: WoodworkUnitGroup, item: WoodworkLineItem, newFinish: string): void {
    const discountPct = this.getGroupDiscount(group);
    const matched = this.getFinishOptionsForItem(item).find(o => o.finish === newFinish);
    if (!matched) {
      item.finish = newFinish;
      this.onWoodworkChanged();
      return;
    }
    item.quality = this.getItemQuality(item);
    item.finish = matched.finish;
    item.baseRate = matched.rate;
    item.netRate = this.calcDiscountedRate(matched.rate, discountPct);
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
    this.recalcLineItem(item, discountPct);
    this.onWoodworkChanged();
  }

  onItemHingeBrandChange(group: WoodworkUnitGroup, item: WoodworkLineItem, brand: HingeBrand): void {
    const discountPct = this.getGroupDiscount(group);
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

    item.netRate = this.calcDiscountedRate(item.baseRate || 0, discountPct);
    item.rateOverride = undefined;
    this.recalcLineItem(item, discountPct);
    this.onWoodworkChanged();
  }

  onLineItemDimensionChange(group: WoodworkUnitGroup, item: WoodworkLineItem): void {
    this.recalcLineItem(item, this.getGroupDiscount(group));
    this.onWoodworkChanged();
  }

  onLineItemRateChange(group: WoodworkUnitGroup, item: WoodworkLineItem): void {
    const discountPct = this.getGroupDiscount(group);
    if (isFrameAndShutterProduct(item.product)) {
      if (isSaliceRateEnding(item.baseRate)) {
        item.hingeBrand = 'Salice';
        item.hinges = true;
      } else if (Math.round(item.baseRate || 0) % 100 === 80) {
        item.hingeBrand = 'Hettich';
      }
    }
    item.netRate = this.calcDiscountedRate(item.baseRate || 0, discountPct);
    item.rateOverride = undefined;
    this.recalcLineItem(item, discountPct);
    this.onWoodworkChanged();
  }

  onLineItemNetRateChange(item: WoodworkLineItem): void {
    item.rateOverride = item.netRate;
    this.recalcLineItem(item);
    this.onWoodworkChanged();
  }

  recalcLineItem(item: WoodworkLineItem, discountPct = 0): void {
    const w = item.width || 0;
    const h = item.height || 0;
    const ded = item.deduction || 0;
    item.area = (item.unitType === 'nos' || item.unitType === 'set')
      ? Math.max(0, h)
      : Math.max(0, (w * h) - ded);
    item.standardPrice = item.area * (item.baseRate || 0);
    if (item.rateOverride !== undefined) {
      item.discountedPrice = item.area * item.rateOverride;
    } else {
      item.netRate = this.calcDiscountedRate(item.baseRate || 0, discountPct);
      item.discountedPrice = this.calcDiscountedAmount(item.standardPrice, discountPct);
    }
  }

  private currentAccessoryTotal(): number {
    return this.project()?.scopes?.accessories ? (this.accessoryScope()?.total || 0) : 0;
  }

  onWoodworkChanged(tab: 'MODULAR' | 'MANUAL_WORKS' = this.getWorkScopeTab()): void {
    const ws = this.getWorkScope(tab);
    if (!ws) return;
    this.commitWorkScopeUpdate(tab, ws);
  }

  applyStandardWoodworkExtras(): void {
    const tab = this.getWorkScopeTab();
    const ws = this.getWorkScope(tab);
    if (!ws) return;

    const customLines = (ws.extras.addonLines || []).filter(l => l.kind === 'custom');
    const standardLines = this.pricingService.buildDefaultWoodworkAddonLines(
      {
        ...MODULAR_EXTRAS_DEFAULTS,
        hettichHingesTotal: 0,
        accessoriesTotal: 0,
      },
      0,
      false
    );

    this.commitWorkScopeUpdate(tab, {
      ...ws,
      extras: {
        ...MODULAR_EXTRAS_DEFAULTS,
        hettichHingesLocked: false,
        hettichHingesTotal: 0,
        accessoriesTotal: 0,
        addonLines: [...standardLines, ...customLines],
      },
    });
  }

  getProfileLightOptions(kind?: string): string[] {
    const base = ['17mm', '10mm', '8mm'];
    return kind === 'ww_profile_lights' ? [...base, 'Neon Light'] : base;
  }

  onAddonThicknessChange(scopeKind: 'WOODWORK' | 'MANUAL_WORKS' | 'CEILING', line: AddonLineItem, value: string): void {
    line.thickness = value || undefined;
    this.onAddonLineChange(scopeKind, line);
  }

  onAddonLabelBlur(scopeKind: 'WOODWORK' | 'MANUAL_WORKS' | 'CEILING'): void {
    if (scopeKind === 'CEILING') this.onFalseCeilingChanged();
    else this.onWoodworkChanged(scopeKind === 'MANUAL_WORKS' ? 'MANUAL_WORKS' : 'MODULAR');
  }

  onAddonLineChange(scopeKind: 'WOODWORK' | 'MANUAL_WORKS' | 'CEILING', line: AddonLineItem, field: 'qty' | 'rate' = 'rate'): void {
    if (scopeKind === 'CEILING') {
      if (field === 'qty' && (line.kind === 'fc_electrical_material' || line.kind === 'fc_painting')) {
        line.qtyOverridden = (Number(line.qty) || 0) !== this.getCeilingAutoAddonQty();
      }
      this.onFalseCeilingChanged();
      return;
    }
    const tab = scopeKind === 'MANUAL_WORKS' ? 'MANUAL_WORKS' : 'MODULAR';
    const ws = this.getWorkScope(tab);
    if (!ws) return;
    if (line.kind === 'ww_hinges') {
      ws.extras.hettichHingesLocked = false;
    }
    this.onWoodworkChanged(tab);
  }

  resetCeilingAddonQty(line: AddonLineItem): void {
    line.qtyOverridden = false;
    line.qty = this.getCeilingAutoAddonQty();
    this.onFalseCeilingChanged();
  }

  addAddonLine(scopeKind: 'WOODWORK' | 'MANUAL_WORKS' | 'CEILING'): void {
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

    if (scopeKind === 'CEILING') {
      const fc = this.falseCeilingScope();
      if (!fc) return;
      const existing = fc.addonLines ?? this.pricingService.buildDefaultCeilingAddonLines(fc);
      const recalculated = this.pricingService.calcCeilingScope({
        ...fc,
        addonLines: [...existing, newLine],
      });
      this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
      return;
    }

    const tab = scopeKind === 'MANUAL_WORKS' ? 'MANUAL_WORKS' : 'MODULAR';
    const ws = this.getWorkScope(tab);
    if (!ws) return;
    const existing = ws.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(ws.extras, 0, false);
    this.commitWorkScopeUpdate(tab, { ...ws, extras: { ...ws.extras, addonLines: [...existing, newLine] } });
  }

  deleteAddonLine(scopeKind: 'WOODWORK' | 'MANUAL_WORKS' | 'CEILING', index: number): void {
    if (scopeKind === 'CEILING') {
      const fc = this.falseCeilingScope();
      if (!fc) return;
      const existing = fc.addonLines ?? this.pricingService.buildDefaultCeilingAddonLines(fc);
      const updated = existing.filter((_, idx) => idx !== index);
      const recalculated = this.pricingService.calcCeilingScope({
        ...fc,
        addonLines: updated,
      });
      this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
      return;
    }

    const tab = scopeKind === 'MANUAL_WORKS' ? 'MANUAL_WORKS' : 'MODULAR';
    const ws = this.getWorkScope(tab);
    if (!ws) return;
    const existing = ws.extras.addonLines ?? this.pricingService.buildDefaultWoodworkAddonLines(ws.extras, 0, false);
    const updated = existing.filter((_, idx) => idx !== index);
    this.commitWorkScopeUpdate(tab, { ...ws, extras: { ...ws.extras, addonLines: updated } });
  }

  // ── False Ceiling Actions ──────────────────────────────────────────────────

  toggleFalseCeilingScope(): void {
    const p = this.project();
    if (!p) return;
    const nextState = !(p.scopes?.falseCeiling ?? false);
    this.projectService.updateProject(p.id, {
      scopes: this.buildUpdatedScopes({ falseCeiling: nextState }),
    });
  }

  enableFalseCeilingScope(): void {
    const p = this.project();
    if (!p) return;
    if (!p.scopes?.falseCeiling) {
      this.projectService.updateProject(p.id, {
        scopes: this.buildUpdatedScopes({ falseCeiling: true }),
      });
    }
    this.openAddCeilingModal();
  }

  isDefaultCeilingPriceEnabled(): boolean {
    const fc = this.falseCeilingScope();
    if (!fc) return false;
    return (fc.electricianCharges || 0) > 0 || (fc.floorProtection || 0) > 0 || (fc.transportation || 0) > 0;
  }

  toggleDefaultCeilingCharges(): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;
    const enable = !this.isDefaultCeilingPriceEnabled();
    const defaultRates: Partial<Record<'fc_electrician' | 'fc_floor_protection' | 'fc_transportation', number>> = {
      fc_electrician: enable ? FALSE_CEILING_RATES.electricianCharges : 0,
      fc_floor_protection: enable ? FALSE_CEILING_RATES.floorProtection : 0,
      fc_transportation: enable ? FALSE_CEILING_RATES.transportation : 0,
    };
    const baseLines = fc.addonLines ?? this.pricingService.buildDefaultCeilingAddonLines(fc);
    const updatedLines = baseLines.map(line => {
      if (line.kind === 'fc_electrician' || line.kind === 'fc_floor_protection' || line.kind === 'fc_transportation') {
        const rate = defaultRates[line.kind] ?? 0;
        return { ...line, qty: 0, length: 0, width: 0, rft: 0, rate, total: rate };
      }
      return line;
    });
    const recalculated = this.pricingService.calcCeilingScope({
      ...fc,
      electricianCharges: defaultRates.fc_electrician ?? 0,
      floorProtection: defaultRates.fc_floor_protection ?? 0,
      transportation: defaultRates.fc_transportation ?? 0,
      addonLines: updatedLines,
    });
    this.projectService.updateProject(this.projectId(), {
      falseCeilingScope: recalculated,
      ...(enable ? {
        scopes: this.buildUpdatedScopes({ falseCeiling: true }),
      } : {}),
    });
  }

  openAddCeilingModal(): void {
    this.newCeilingRoomNameInput = '';
    const existingNames = new Set(
      (this.falseCeilingScope()?.rooms ?? []).map(r => r.roomName.trim().toLowerCase())
    );
    const preselected = this.ceilingRoomOptions.filter(opt => existingNames.has(opt.toLowerCase()));
    this.selectedCeilingRoomNames.set(preselected);
    this.isAddCeilingModalOpen.set(true);
  }

  closeAddCeilingModal(): void {
    this.isAddCeilingModalOpen.set(false);
  }

  isCeilingRoomSelected(name: string): boolean {
    return this.selectedCeilingRoomNames().some(n => n.toLowerCase() === name.toLowerCase());
  }

  toggleCeilingRoomOption(name: string): void {
    this.selectedCeilingRoomNames.update(list =>
      list.some(n => n.toLowerCase() === name.toLowerCase())
        ? list.filter(n => n.toLowerCase() !== name.toLowerCase())
        : [...list, name]
    );
  }

  selectAllCeilingRooms(): void {
    this.selectedCeilingRoomNames.set([...this.ceilingRoomOptions]);
  }

  clearCeilingRoomSelection(): void {
    this.selectedCeilingRoomNames.set([]);
  }

  private createZeroCeilingRoom(roomName: string, rate: number, idSuffix: string | number): FalseCeilingRoom {
    return {
      id: `fc-${Date.now()}-${idSuffix}-${Math.random().toString(36).slice(2, 5)}`,
      roomName,
      length: 0,
      width: 0,
      grossArea: 0,
      wastagePercent: FALSE_CEILING_RATES.wastagePercent,
      billableSft: 0,
      rftLength: 0,
      rftWidth: 0,
      rft: 0,
      totalRft: 0,
      manualAdjustmentSft: 0,
      rate,
      total: 0,
    };
  }

  confirmAddCeilingRooms(): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;

    const defaultRate = fc.ratePerSft || 65;
    const selectedSet = new Set(this.selectedCeilingRoomNames().map(n => n.toLowerCase()));
    const standardOptionSet = new Set(this.ceilingRoomOptions.map(o => o.toLowerCase()));
    const existingRoomsByLower = new Map<string, FalseCeilingRoom>();
    const customRooms: FalseCeilingRoom[] = [];

    for (const room of fc.rooms) {
      const key = room.roomName.trim().toLowerCase();
      if (standardOptionSet.has(key)) {
        if (!existingRoomsByLower.has(key)) {
          existingRoomsByLower.set(key, room);
        }
      } else {
        customRooms.push(room);
      }
    }

    const customInput = this.newCeilingRoomNameInput.trim();
    if (customInput) {
      const matchedStandard = this.ceilingRoomOptions.find(
        opt => opt.toLowerCase() === customInput.toLowerCase()
      );
      if (matchedStandard) {
        selectedSet.add(matchedStandard.toLowerCase());
      } else if (!customRooms.some(r => r.roomName.trim().toLowerCase() === customInput.toLowerCase())) {
        customRooms.push(this.createZeroCeilingRoom(customInput, defaultRate, 'custom'));
      }
    }

    const orderedStandardRooms: FalseCeilingRoom[] = [];
    this.ceilingRoomOptions.forEach((opt, idx) => {
      const key = opt.toLowerCase();
      if (selectedSet.has(key)) {
        const existing = existingRoomsByLower.get(key);
        orderedStandardRooms.push(existing ?? this.createZeroCeilingRoom(opt, defaultRate, idx));
      }
    });

    const updatedRooms = [...orderedStandardRooms, ...customRooms];
    const recalculated = this.pricingService.calcCeilingScope({ ...fc, rooms: updatedRooms });
    this.projectService.updateProject(this.projectId(), {
      falseCeilingScope: recalculated,
      scopes: this.buildUpdatedScopes({ falseCeiling: true }),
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

  getCeilingRoomTotalRft(room: FalseCeilingRoom): number {
    return this.pricingService.calcCeilingRoomTotalRft(room);
  }

  getCeilingTotalBillableRft(): number {
    const fc = this.falseCeilingScope();
    if (!fc) return 0;
    if (fc.totalBillableRft !== undefined) return fc.totalBillableRft;
    return Math.round(
      (fc.rooms || []).reduce((sum, r) => sum + this.getCeilingRoomTotalRft(r), 0) * 100
    ) / 100;
  }

  getCeilingAutoAddonQty(): number {
    const sft = this.falseCeilingScope()?.totalBillableSft || 0;
    return Math.round((sft + this.getCeilingTotalBillableRft()) * 100) / 100;
  }

  onCeilingRftDimensionChange(room: FalseCeilingRoom): void {
    const l = Math.max(0, Number(room.rftLength) || 0);
    const w = Math.max(0, Number(room.rftWidth) || 0);
    const iterations = Math.max(0, Number(room.rft) || 0);
    room.totalRft = Math.round(l * w * iterations * 100) / 100;
    room.manualAdjustmentSft = 0;
    this.onCeilingDimensionChange(room);
  }

  onCeilingTotalRftChange(room: FalseCeilingRoom, value: number): void {
    room.totalRft = Math.max(0, Number(value) || 0);
    room.manualAdjustmentSft = 0;
    this.onCeilingDimensionChange(room);
  }

  onCeilingDimensionChange(room: FalseCeilingRoom): void {
    const gross = (room.length || 0) * (room.width || 0);
    room.grossArea = gross;
    room.billableSft = this.pricingService.calcCeilingBillableSft(room.length, room.width);
    const totalRft = this.getCeilingRoomTotalRft(room);
    room.totalRft = totalRft;
    room.total = (room.billableSft + totalRft) * (room.rate || 65);
    this.onFalseCeilingChanged();
  }

  onFalseCeilingChanged(): void {
    const fc = this.falseCeilingScope();
    if (!fc) return;

    const recalculated = this.pricingService.calcCeilingScope(fc);
    this.projectService.updateProject(this.projectId(), { falseCeilingScope: recalculated });
  }

  // ── Shared Catalog Actions (Accessories / Appliances / Others) ─────────────

  private getCurrentCatalogKind(): 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS' {
    return this.activeCatalogScopeKind() ?? 'ACCESSORIES';
  }

  toggleActiveCatalogScope(): void {
    const p = this.project();
    if (!p) return;
    const kind = this.getCurrentCatalogKind();
    const cfg = this.catalogConfigs[kind];
    const nextState = !(p.scopes?.[cfg.enabledFlag] ?? false);
    this.projectService.updateProject(p.id, {
      scopes: this.buildUpdatedScopes({ [cfg.enabledFlag]: nextState }),
    });
  }

  openAddCatalogItemModal(): void {
    this.addCatalogModalScope.set(this.getCurrentCatalogKind());
    this.editingCatalogItemId.set(null);
    this.newAccessoryName = '';
    this.newAccessoryDesc = '';
    this.newAccessoryRate = 2500;
    this.newAccessoryQty = 1;
    this.newAccessoryBrand = '';
    this.newAccessoryModel = '';
    this.isAddCustomAccessoryModalOpen.set(true);
  }

  closeAddAccessoryModal(): void {
    this.editingCatalogItemId.set(null);
    this.isAddCustomAccessoryModalOpen.set(false);
  }

  openEditCatalogItemModal(item: AccessoryItem): void {
    this.addCatalogModalScope.set(this.getCurrentCatalogKind());
    this.editingCatalogItemId.set(item.id);
    this.newAccessoryName = item.name;
    this.newAccessoryDesc = item.description;
    this.newAccessoryRate = item.rate;
    this.newAccessoryQty = item.quantity;
    this.newAccessoryBrand = item.brand || '';
    this.newAccessoryModel = item.model || '';
    this.isAddCustomAccessoryModalOpen.set(true);
  }

  confirmAddCustomAccessory(): void {
    const name = this.newAccessoryName.trim();
    if (!name) return;

    const kind = this.addCatalogModalScope();
    const cfg = this.catalogConfigs[kind];
    const scope = this.getCatalogScopeByKind(kind);
    if (!scope) return;

    const editId = this.editingCatalogItemId();
    const rate = this.newAccessoryRate || 1000;
    const qty = this.newAccessoryQty || 1;

    if (editId) {
      // UPDATE existing item
      const updatedItems = scope.items.map(i =>
        i.id === editId
          ? {
              ...i,
              name,
              brand: this.newAccessoryBrand.trim() || undefined,
              model: this.newAccessoryModel.trim() || undefined,
              description: this.newAccessoryDesc.trim() || cfg.defaultDesc,
              rate,
              quantity: qty,
              total: rate * qty,
            }
          : i
      );
      this.commitCatalogScopeUpdate(kind, updatedItems);
    } else {
      // ADD new item
      const idPrefix = kind === 'APPLIANCES' ? 'app' : kind === 'OTHERS' ? 'oth' : 'acc';
      const newItem: AccessoryItem = {
        id: `${idPrefix}-${Date.now()}`,
        name,
        brand: this.newAccessoryBrand.trim() || undefined,
        model: this.newAccessoryModel.trim() || undefined,
        description: this.newAccessoryDesc.trim() || cfg.defaultDesc,
        rate,
        quantity: qty,
        total: rate * qty,
      };
      this.commitCatalogScopeUpdate(kind, [...scope.items, newItem]);
    }

    this.closeAddAccessoryModal();
  }

  incrementCatalogItem(item: AccessoryItem): void {
    item.quantity = (item.quantity || 0) + 1;
    this.onCatalogItemsChanged();
  }

  decrementCatalogItem(item: AccessoryItem): void {
    if ((item.quantity || 0) > 0) {
      item.quantity = (item.quantity || 0) - 1;
      this.onCatalogItemsChanged();
    }
  }

  deleteCatalogItem(index: number): void {
    const kind = this.getCurrentCatalogKind();
    const scope = this.getCatalogScopeByKind(kind);
    if (!scope) return;
    this.commitCatalogScopeUpdate(kind, scope.items.filter((_, idx) => idx !== index));
  }

  clearAllCatalogItems(): void {
    const kind = this.getCurrentCatalogKind();
    const scope = this.getCatalogScopeByKind(kind);
    if (!scope) return;
    this.commitCatalogScopeUpdate(kind, scope.items.map(i => ({ ...i, quantity: 0, total: 0 })));
  }

  onCatalogItemsChanged(): void {
    const kind = this.getCurrentCatalogKind();
    const scope = this.getCatalogScopeByKind(kind);
    if (!scope) return;
    this.commitCatalogScopeUpdate(kind, scope.items);
  }

  onCatalogDiscountChange(newDiscount: number): void {
    const kind = this.activeCatalogScopeKind();
    if (!kind) return;
    const scope = this.getCatalogScopeByKind(kind);
    if (!scope) return;
    const cfg = this.catalogConfigs[kind];
    const recalculated = this.pricingService.calcAccessoriesScope({ ...scope, discountPercent: +newDiscount });
    this.projectService.updateProject(this.projectId(), { [cfg.scopeProp]: recalculated });
  }

  private commitCatalogScopeUpdate(
    kind: 'ACCESSORIES' | 'APPLIANCES' | 'OTHERS',
    items: AccessoryItem[]
  ): void {
    const cfg = this.catalogConfigs[kind];
    const recalculated = this.pricingService.calcAccessoriesScope({ items });
    const hasSelected = recalculated.items.some(i => (i.quantity || 0) > 0);
    this.projectService.updateProject(this.projectId(), {
      [cfg.scopeProp]: recalculated,
      scopes: this.buildUpdatedScopes({ [cfg.enabledFlag]: hasSelected }),
    });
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

    if (p.id === 'demo-la-italiya-01') {
      if (
        !p.woodworkScope ||
        !p.manualWorksScope ||
        !p.falseCeilingScope ||
        !p.accessoryScope ||
        !p.appliancesScope ||
        !p.othersScope
      ) {
        const demo = createDemoQuotation();
        this.projectService.updateProject(p.id, {
          woodworkScope: p.woodworkScope || demo.woodworkScope,
          manualWorksScope: p.manualWorksScope || demo.manualWorksScope,
          falseCeilingScope: p.falseCeilingScope || demo.falseCeilingScope,
          accessoryScope: p.accessoryScope || demo.accessoryScope,
          appliancesScope: p.appliancesScope || demo.appliancesScope,
          othersScope: p.othersScope || demo.othersScope,
          paymentSchedule: p.paymentSchedule || demo.paymentSchedule,
          scopes: {
            falseCeiling: true,
            manualWorks: true,
            woodwork: true,
            accessories: true,
            appliances: false,
            others: false,
            ...p.scopes,
          },
        });
        p = this.project() ?? p;
      }
      this.ensureAddonLines(p);
      return;
    }

    if (
      !p.woodworkScope ||
      !p.manualWorksScope ||
      !p.falseCeilingScope ||
      !p.accessoryScope ||
      !p.appliancesScope ||
      !p.othersScope
    ) {
      const roomNames = (p.rooms || []).map(r => r.name);
      const emptyWoodwork = this.pricingService.calcWoodworkScope(
        createEmptyWoodworkScope(roomNames, p.tier, 'ww-rm'),
        0,
        { includeAccessories: true }
      );
      const emptyManualWorks = this.pricingService.calcWoodworkScope(
        createEmptyWoodworkScope(roomNames, p.tier, 'mw-rm'),
        0,
        { includeAccessories: false }
      );
      const emptyCeiling = this.pricingService.calcCeilingScope(createEmptyFalseCeilingScope([], p.tier));
      const emptyAccessories = createEmptyAccessoryScope();
      const emptyAppliances = createEmptyAppliancesScope();
      const emptyOthers = createEmptyOthersScope();

      this.projectService.updateProject(p.id, {
        woodworkScope: p.woodworkScope || emptyWoodwork,
        manualWorksScope: p.manualWorksScope || emptyManualWorks,
        falseCeilingScope: p.falseCeilingScope || emptyCeiling,
        accessoryScope: p.accessoryScope || emptyAccessories,
        appliancesScope: p.appliancesScope || emptyAppliances,
        othersScope: p.othersScope || emptyOthers,
        paymentSchedule: p.paymentSchedule || STANDARD_PAYMENT_SCHEDULE.map(m => ({ ...m, amount: 0 })),
        scopes: {
          falseCeiling: p.scopes?.falseCeiling ?? false,
          manualWorks: p.scopes?.manualWorks ?? true,
          woodwork: p.scopes?.woodwork ?? true,
          accessories: p.scopes?.accessories ?? false,
          appliances: p.scopes?.appliances ?? false,
          others: p.scopes?.others ?? false,
        },
      });
      p = this.project() ?? p;
    }
    this.ensureAddonLines(p);
  }

  private ensureWorkScopeAddonsSeeded(
    ws: WoodworkScope,
    accTotal: number,
    includeAccessories: boolean
  ): WoodworkScope | undefined {
    if (!ws.extras?.addonLines) {
      return {
        ...ws,
        extras: {
          ...ws.extras,
          indirectProfileLightsSeeded: true,
          addonLines: this.pricingService.buildDefaultWoodworkAddonLines(ws.extras, accTotal, includeAccessories),
        },
      };
    }
    const existingMigrated = this.pricingService.migrateWoodworkAddonLines(ws.extras.addonLines);
    if (!ws.extras.indirectProfileLightsSeeded || existingMigrated.changed) {
      const existingLines = existingMigrated.lines.map(line =>
        line.kind === 'ww_profile_lights' && line.label === 'Direct Profile Lights'
          ? { ...line, label: 'Direct Profile Lighting' }
          : line
      );
      if (!existingLines.some(l => l.kind === 'ww_indirect_profile_lights')) {
        const indirectRate = ws.extras.indirectProfileLightsRate ?? 550;
        const indirectRft = ws.extras.indirectProfileLightsRft || 0;
        const indirectLine: AddonLineItem = {
          id: 'ww-addon-indirect-profile-lights',
          label: 'Indirect Profile Lighting',
          qty: indirectRft,
          length: 0,
          rft: 0,
          rate: indirectRate,
          total: indirectRft * indirectRate,
          requireMeasure: true,
          kind: 'ww_indirect_profile_lights',
          note: 'Qty × Rate',
        };
        const directIdx = existingLines.findIndex(l => l.kind === 'ww_profile_lights');
        const lowerIdx = existingLines.findIndex(l => l.kind === 'ww_lower_electrical');
        const insertIdx = directIdx >= 0 ? directIdx + 1 : (lowerIdx >= 0 ? lowerIdx : existingLines.length);
        existingLines.splice(insertIdx, 0, indirectLine);
      }
      return this.pricingService.calcWoodworkScope(
        {
          ...ws,
          extras: {
            ...ws.extras,
            indirectProfileLightsSeeded: true,
            addonLines: existingLines,
          },
        },
        accTotal,
        { includeAccessories }
      );
    }
    return undefined;
  }

  private ensureAddonLines(project: Project): void {
    const updates: Partial<Project> = {};
    if (project.woodworkScope) {
      const seededWW = this.ensureWorkScopeAddonsSeeded(project.woodworkScope, 0, false);
      if (seededWW) {
        updates.woodworkScope = seededWW;
      }
    }
    if (project.manualWorksScope) {
      const seededMW = this.ensureWorkScopeAddonsSeeded(project.manualWorksScope, 0, false);
      if (seededMW) {
        updates.manualWorksScope = seededMW;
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
      } else {
        const { lines: migratedLines, changed: labelsChanged } = this.pricingService.migrateCeilingAddonLines(fc.addonLines);
        if (!fc.extendedAddonsSeeded || labelsChanged) {
          const fcLines = [...migratedLines];
          if (!fc.extendedAddonsSeeded) {
            const extraDefaults: Array<{ id: string; label: string; kind: 'fc_ac_copper_wiring' | 'fc_fire_sprinklers' | 'fc_smoke_alarms'; note: string }> = [
              { id: 'fc-addon-ac-copper', label: 'AC Copper Wiring', kind: 'fc_ac_copper_wiring', note: 'Default amount or Qty × Rate' },
              { id: 'fc-addon-fire-sprinklers', label: 'Fire Sprinklers', kind: 'fc_fire_sprinklers', note: 'Default amount or Qty × Rate' },
              { id: 'fc-addon-smoke-alarms', label: 'Smoke Alarms', kind: 'fc_smoke_alarms', note: 'Default amount or Qty × Rate' },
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
          }
          updates.falseCeilingScope = {
            ...fc,
            extendedAddonsSeeded: true,
            addonLines: fcLines,
          };
        }
      }
    }
    if (Object.keys(updates).length) {
      this.projectService.updateProject(project.id, updates);
    }
  }
}
