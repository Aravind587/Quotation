import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { PricingService } from '../../services/pricing.service';
import { SettingsService } from '../../services/settings.service';
import { UiStateService } from '../../services/ui-state.service';
import { Project, Room, RoomItem, ProjectTier, Product, QualityTier } from '../../models';
import { getRoomCategory } from '../../shared/room-category-map';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';

@Component({
  selector: 'app-builder-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  styles: [`
    .btn-olive { background: #5c4a1e; color: white; }
    .btn-olive:hover { background: #6e5924; }
    .toggle-track {
      width: 36px; height: 20px; border-radius: 10px;
      display: inline-flex; align-items: center;
      cursor: pointer; transition: background 0.2s;
    }
    .toggle-track.on { background: #16a34a; }
    .toggle-track.off { background: #d6d3d1; }
    .toggle-thumb {
      width: 16px; height: 16px; border-radius: 50%;
      background: white; transition: transform 0.2s;
      flex-shrink: 0; margin: 2px;
    }
    .toggle-track.on .toggle-thumb { transform: translateX(16px); }
  `],
  template: `
    <div class="flex overflow-hidden" style="height:calc(100vh - 56px)">

      <!-- LEFT SIDEBAR: Rooms -->
      <aside class="w-48 flex-shrink-0 bg-white border-r border-stone-200 flex flex-col overflow-hidden">
        <div class="px-3 pt-4 pb-2">
          <span class="text-xs font-semibold uppercase tracking-widest text-stone-400">Rooms</span>
        </div>

        <div class="flex-1 overflow-y-auto">
          @for (room of project()?.rooms ?? []; track room.id) {
            @if (editingRoomId() === room.id) {
              <div class="px-2 py-1">
                <input
                  class="w-full border border-stone-300 rounded px-2 py-1 text-xs focus:outline-none"
                  [value]="room.name"
                  (blur)="saveRoomName($event, room.id)"
                  (keydown.enter)="saveRoomName($event, room.id)"
                  autofocus />
              </div>
            } @else {
              <button
                [class]="'w-full text-left px-3 py-2 text-sm flex items-center justify-between transition-colors group ' +
                  (selectedRoomId() === room.id
                    ? 'bg-stone-100 font-semibold text-stone-900 border-l-2'
                    : 'text-stone-600 hover:bg-stone-50')"
                [style]="selectedRoomId() === room.id ? 'border-left-color:#5c4a1e' : ''"
                (click)="selectRoom(room.id)">
                <div class="flex flex-col min-w-0">
                  <span class="truncate">{{room.name}}</span>
                  @if (room.dimensions?.length && room.dimensions?.width) {
                    <span class="text-xs text-stone-400 font-normal">
                      {{room.dimensions!.length}}×{{room.dimensions!.width}} ft
                    </span>
                  }
                </div>
                <span class="opacity-0 group-hover:opacity-100 text-stone-400 ml-1 shrink-0"
                      (click)="openRoomEditPanel($event, room.id)">
                  <app-icon name="Edit2" [size]="10" />
                </span>
              </button>
            }
          }
        </div>

        <div class="border-t border-stone-100 p-3">
          <button
            class="text-sm font-medium w-full text-left transition-colors"
            style="color:#5c4a1e"
            (click)="addRoom()">
            + Add room
          </button>
        </div>
      </aside>

      <!-- CENTER PANEL: Products -->
      <main class="flex-1 overflow-y-auto p-6" style="background:#f5f0e8">

        @if (selectedRoom()) {
          <div>
            <h2 class="text-xl font-bold text-stone-800">{{ selectedRoom()!.name }}</h2>
            <p class="text-stone-500 text-sm mt-0.5">
              {{ selectedRoomItemCount() }} of {{ roomProducts().length }} items selected
            </p>

            <!-- Tier tabs -->
            <div class="flex gap-1 mt-4 mb-5">
              @for (tier of tiers; track tier) {
                <button
                  [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' +
                    (selectedTier() === tier ? 'text-white' : 'text-stone-600 hover:bg-stone-200')"
                  [style]="selectedTier() === tier ? 'background:#5c4a1e' : 'background:transparent'"
                  (click)="selectTier(tier)">
                  {{ tier }}
                </button>
              }
            </div>

            <!-- Product list -->
            <div class="space-y-2">
              @for (product of roomProducts(); track product.id) {
                <div class="bg-white rounded-xl p-4 flex items-start gap-3 border border-stone-100 shadow-sm">

                  <!-- Toggle -->
                  <button
                    class="shrink-0 mt-0.5"
                    [attr.aria-checked]="isItemSelected(product.id)"
                    role="switch"
                    (click)="toggleItem(product)">
                    <span [class]="'toggle-track ' + (isItemSelected(product.id) ? 'on' : 'off')">
                      <span class="toggle-thumb"></span>
                    </span>
                  </button>

                  <!-- Thumbnail placeholder -->
                  <div class="w-10 h-10 rounded-lg bg-stone-100 shrink-0 flex items-center justify-center text-stone-300 overflow-hidden">
                    @if (product.images && product.images.length > 0) {
                      <img [src]="product.images[0]" [alt]="product.name" class="w-full h-full object-cover" />
                    } @else {
                      <app-icon name="Package" [size]="18" />
                    }
                  </div>

                  <!-- Info -->
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm font-medium text-stone-800">{{ product.name }}</span>
                      <span [class]="tierBadgeClass(selectedTier())">{{ selectedTier() }}</span>
                    </div>
                    <p class="text-xs text-stone-400 mt-0.5">{{ getMaterialSpec(product.id, selectedTier()) }}</p>
                    <p class="text-xs text-stone-400 mt-0.5">
                      {{ getRate(product.id, selectedTier()) }}
                      <span class="text-stone-300"> / {{ unitLabel(product) }}</span>
                    </p>
                  </div>

                  <!-- Dimension inputs (shown when toggled on) -->
                  @if (isItemSelected(product.id)) {
                    <div class="shrink-0">
                      @if (product.unitType === 'per_sqft') {
                        <div class="flex items-center gap-1 text-xs">
                          <input type="number" min="1"
                                 class="w-14 border border-stone-200 rounded px-1.5 py-1 text-xs focus:outline-none text-center"
                                 [value]="getItemDimension(product.id, 'length')"
                                 (change)="updateItemDimension(product, 'length', +$any($event.target).value)"
                                 placeholder="L" />
                          <span class="text-stone-300">×</span>
                          <input type="number" min="1"
                                 class="w-14 border border-stone-200 rounded px-1.5 py-1 text-xs focus:outline-none text-center"
                                 [value]="getItemDimension(product.id, 'width')"
                                 (change)="updateItemDimension(product, 'width', +$any($event.target).value)"
                                 placeholder="W" />
                          <span class="text-stone-400">ft</span>
                        </div>
                      } @else if (product.unitType === 'per_rft') {
                        <input type="number" min="1"
                               class="w-16 border border-stone-200 rounded px-1.5 py-1 text-xs focus:outline-none text-center"
                               [value]="getItemDimension(product.id, 'length')"
                               (change)="updateItemDimension(product, 'length', +$any($event.target).value)"
                               placeholder="rft" />
                      } @else {
                        <input type="number" min="1"
                               class="w-16 border border-stone-200 rounded px-1.5 py-1 text-xs focus:outline-none text-center"
                               [value]="getItemQty(product.id)"
                               (change)="updateItemQty(product, +$any($event.target).value)"
                               placeholder="qty" />
                      }
                    </div>
                  }

                </div>
              }

              @if (roomProducts().length === 0) {
                <div class="text-center py-10 text-stone-400 text-sm">
                  No products available for this room.
                </div>
              }
            </div>

            <button class="mt-4 text-sm font-medium transition-colors"
                    style="color:#5c4a1e">
              + Add Custom Product to {{ selectedRoom()!.name }}
            </button>
          </div>
        } @else {
          <div class="flex items-center justify-center h-full text-stone-400 text-sm">
            Select a room from the left panel
          </div>
        }
      </main>

      <!-- RIGHT PANEL: Quotation Total -->
      <aside class="w-72 flex-shrink-0 bg-stone-900 text-white flex flex-col overflow-y-auto">
        <div class="p-5 flex-1">

          <p class="text-xs uppercase tracking-widest text-stone-400 font-medium">Quotation Total</p>
          <p class="text-4xl font-bold mt-1">{{ formatCurrency(totalAmount()) }}</p>
          <p class="text-xs text-stone-400 mt-0.5">excl. GST &amp; discount</p>

          <div class="border-t border-stone-700 my-4"></div>

          <!-- Room breakdown -->
          @for (room of project()?.rooms ?? []; track room.id) {
            <div class="flex items-center justify-between py-1.5">
              <span class="text-sm text-stone-300 truncate max-w-[60%]">{{ room.name }}</span>
              <span class="text-sm text-stone-300">
                @if (roomAmount(room) > 0) {
                  {{ formatCurrency(roomAmount(room)) }}
                } @else {
                  —
                }
              </span>
            </div>
          }

          <div class="border-t border-stone-700 my-4"></div>

          <!-- Subtotal / GST / Grand Total -->
          <div class="space-y-2">
            <div class="flex justify-between text-sm text-stone-400">
              <span>Subtotal</span>
              <span>{{ formatCurrency(totalAmount()) }}</span>
            </div>
            <div class="flex justify-between text-sm text-stone-400">
              <span>GST ({{ settingsService.settings().gstPercent }}%)</span>
              <span>{{ formatCurrency(totalAmount() * settingsService.settings().gstPercent / 100) }}</span>
            </div>
            <div class="flex justify-between text-sm font-bold text-white pt-2 border-t border-stone-700">
              <span>Grand Total</span>
              <span>{{ formatCurrency(totalAmount() * (1 + settingsService.settings().gstPercent / 100)) }}</span>
            </div>

            <!-- Client summary -->
            <div class="mt-3 pt-3 border-t border-stone-700">
              @if (project()?.client?.name) {
                <p class="text-xs text-stone-300">
                  Client: <span class="text-white font-medium">{{ project()!.client!.name }}</span>
                </p>
              } @else {
                <p class="text-xs text-stone-500 italic">No client added</p>
              }
            </div>
          </div>
        </div>

        <!-- Bottom actions -->
        <div class="p-5 border-t border-stone-700">
          <button
            class="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-colors btn-olive mb-3"
            style="background:#5c4a1e"
            (click)="goToPreview()">
            Preview &amp; Download
          </button>
          <button
            class="w-full text-center text-xs text-stone-400 underline hover:text-stone-300 transition-colors"
            (click)="openClientPanel()">
            Client Details
          </button>
        </div>
      </aside>

      <!-- Client Details Slide-over -->
      @if (uiState.clientPanelOpen()) {
        <!-- Backdrop -->
        <div class="fixed inset-0 bg-black/40 z-40" (click)="uiState.closeClientPanel()"></div>

        <!-- Drawer -->
        <div class="fixed right-0 top-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col">
          <div class="flex items-center justify-between px-5 py-4 border-b border-stone-200">
            <h3 class="font-semibold text-stone-800">Client Details</h3>
            <button (click)="uiState.closeClientPanel()"
                    class="text-stone-400 hover:text-stone-700 transition-colors">
              <app-icon name="X" [size]="18" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-5 space-y-4">
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">
                Client Name <span class="text-red-500">*</span>
              </label>
              <input type="text" [(ngModel)]="clientName"
                     class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="e.g. Rahul Sharma" />
            </div>
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Phone</label>
              <input type="tel" [(ngModel)]="clientPhone"
                     class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="+91 98765 43210" />
            </div>
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Email</label>
              <input type="email" [(ngModel)]="clientEmail"
                     class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="client@example.com" />
            </div>
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Address</label>
              <textarea [(ngModel)]="clientAddress" rows="3"
                        class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 resize-none"
                        placeholder="Flat / Street / City"></textarea>
            </div>
          </div>

          <div class="p-5 border-t border-stone-200 flex gap-3">
            <button (click)="uiState.closeClientPanel()"
                    class="flex-1 py-2 rounded-lg border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50">
              Cancel
            </button>
            <button (click)="saveClient()"
                    [disabled]="!clientName.trim()"
                    class="flex-1 py-2 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-40"
                    style="background:#5c4a1e">
              Save
            </button>
          </div>
        </div>
      }

      <!-- Room Edit Panel -->
      @if (roomEditPanelOpen()) {
        <!-- Backdrop -->
        <div class="fixed inset-0 bg-black/40 z-40" (click)="closeRoomEditPanel()"></div>

        <!-- Drawer -->
        <div class="fixed left-0 top-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col">
          <div class="flex items-center justify-between px-5 py-4 border-b border-stone-200">
            <h3 class="font-semibold text-stone-800">Edit Room</h3>
            <button (click)="closeRoomEditPanel()"
                    class="text-stone-400 hover:text-stone-700 transition-colors">
              <app-icon name="X" [size]="18" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-5 space-y-4">
            <!-- Room Name -->
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Room Name</label>
              <input type="text" [(ngModel)]="editRoomName"
                     class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     placeholder="e.g. Living Room" />
            </div>

            <!-- Dimensions -->
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-2">Room Dimensions</label>
              <div class="flex gap-3">
                <div class="flex-1">
                  <label class="block text-xs text-stone-400 mb-1">Length (ft)</label>
                  <input type="number" min="0" [(ngModel)]="editRoomLength"
                         (ngModelChange)="onDimensionChange()"
                         class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                         placeholder="0" />
                </div>
                <div class="flex-1">
                  <label class="block text-xs text-stone-400 mb-1">Width (ft)</label>
                  <input type="number" min="0" [(ngModel)]="editRoomWidth"
                         (ngModelChange)="onDimensionChange()"
                         class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                         placeholder="0" />
                </div>
              </div>
            </div>

            <!-- LED Rope Length -->
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">LED Rope Length (ft)</label>
              @if (editRoomLength > 0 && editRoomWidth > 0) {
                <p class="text-xs text-stone-400 mb-1">
                  Auto-calculated perimeter: {{2 * (editRoomLength + editRoomWidth)}} ft
                </p>
              }
              <input type="number" min="0" [(ngModel)]="editLedRopeLength"
                     class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                     [placeholder]="editRoomLength > 0 && editRoomWidth > 0 ? '' + 2 * (editRoomLength + editRoomWidth) : '54'" />
            </div>
          </div>

          <div class="p-5 border-t border-stone-200 flex gap-3">
            <button (click)="closeRoomEditPanel()"
                    class="flex-1 py-2 rounded-lg border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50">
              Cancel
            </button>
            <button (click)="saveRoomEdit()"
                    class="flex-1 py-2 rounded-lg text-sm font-semibold text-white transition-colors"
                    style="background:#5c4a1e">
              Save &amp; Apply
            </button>
          </div>
        </div>
      }

    </div>
  `,
})
export class BuilderPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  projectService = inject(ProjectService);
  private pricingService = inject(PricingService);
  settingsService = inject(SettingsService);
  uiState = inject(UiStateService);

  readonly products = productsData as Product[];
  readonly qualityTiers = qualityTiersData as QualityTier[];

  projectId = signal<string>('');
  selectedRoomId = signal<string | null>(null);
  selectedTier = signal<ProjectTier>('Standard');
  editingRoomId = signal<string | null>(null);

  // Room edit panel state
  roomEditPanelOpen = signal<boolean>(false);
  editingRoomIdForPanel = signal<string | null>(null);

  // Room edit form fields
  editRoomName = '';
  editRoomLength = 0;
  editRoomWidth = 0;
  editLedRopeLength = 0;

  // Client form fields (transient, not persisted until Save)
  clientName  = '';
  clientPhone = '';
  clientEmail = '';
  clientAddress = '';

  tiers: ProjectTier[] = ['Economy', 'Standard', 'Premium', 'Luxury'];

  project = computed(() => this.projectService.getProject(this.projectId()));

  selectedRoom = computed((): Room | undefined => {
    const p = this.project();
    if (!p) return undefined;
    return p.rooms.find(r => r.id === this.selectedRoomId()) ?? p.rooms[0];
  });

  roomProducts = computed((): Product[] => {
    const room = this.selectedRoom();
    if (!room) return [];
    const category = getRoomCategory(room.name);
    const categoryProducts = this.products.filter(p => p.categoryId === category);
    // Always show false ceiling and LED rope for every room
    const alwaysShown = this.products.filter(
      p => p.id === 'false-ceiling' || p.id === 'led-rope-light'
    );
    // Merge: category products + always-shown, deduplicating by id
    const seen = new Set(categoryProducts.map(p => p.id));
    const extras = alwaysShown.filter(p => !seen.has(p.id));
    return [...categoryProducts, ...extras];
  });

  selectedRoomItemCount = computed((): number => {
    const room = this.selectedRoom();
    if (!room) return 0;
    // Count all selected items regardless of tier to avoid undercounting
    return room.selectedItems.length;
  });

  totalAmount = computed((): number => {
    const p = this.project();
    if (!p) return 0;
    let total = 0;
    for (const room of p.rooms) {
      total += this._calcRoomAmount(room);
    }
    return total;
  });

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      const id = params['projectId'];
      if (id) {
        this.projectId.set(id);
        const p = this.project();
        if (p) {
          this.selectedTier.set(p.tier);
          if (p.rooms.length) {
            this.selectedRoomId.set(p.rooms[0].id);
          }
        }
      }
    });
  }

  selectTier(tier: ProjectTier): void {
    this.selectedTier.set(tier);
    this.projectService.updateProject(this.projectId(), { tier });
  }

  openClientPanel(): void {
    const c = this.project()?.client;
    this.clientName    = c?.name    ?? '';
    this.clientPhone   = c?.phone   ?? '';
    this.clientEmail   = c?.email   ?? '';
    this.clientAddress = c?.address ?? '';
    this.uiState.openClientPanel();
  }

  saveClient(): void {
    if (!this.clientName.trim()) return;
    this.projectService.updateProject(this.projectId(), {
      client: {
        name:    this.clientName.trim(),
        phone:   this.clientPhone.trim(),
        email:   this.clientEmail.trim(),
        address: this.clientAddress.trim(),
      }
    });
    this.uiState.closeClientPanel();
  }

  selectRoom(roomId: string): void {
    this.selectedRoomId.set(roomId);
    this.editingRoomId.set(null);
  }

  addRoom(): void {
    const id = this.projectId();
    if (!id) return;
    const room = this.projectService.addRoom(id, 'New Room');
    this.selectedRoomId.set(room.id);
    this.editingRoomId.set(room.id);
  }

  startRenameRoom(event: Event, roomId: string): void {
    event.stopPropagation();
    this.editingRoomId.set(roomId);
  }

  saveRoomName(event: Event, roomId: string): void {
    const value = (event.target as HTMLInputElement).value.trim();
    if (value) {
      this.projectService.updateRoom(this.projectId(), roomId, { name: value });
    }
    this.editingRoomId.set(null);
  }

  isItemSelected(productId: string): boolean {
    const room = this.selectedRoom();
    if (!room) return false;
    return room.selectedItems.some(
      i => i.productId === productId && i.tier === this.selectedTier()
    );
  }

  toggleItem(product: Product): void {
    const room = this.selectedRoom();
    if (!room) return;

    const productEntry = this.products.find(p => p.id === product.id);
    const dims = productEntry?.defaultDimensions ?? { length: 1, width: 1 };

    const item: RoomItem = {
      productId: product.id,
      tier: this.selectedTier(),
      dimensions: { length: dims.length, width: dims.width },
      quantity: 1,
      selectedAddonIds: [],
    };
    this.projectService.toggleItem(this.projectId(), room.id, item);
  }

  getItemDimension(productId: string, axis: 'length' | 'width'): number {
    const room = this.selectedRoom();
    if (!room) return 0;
    const item = room.selectedItems.find(
      i => i.productId === productId && i.tier === this.selectedTier()
    );
    return item?.dimensions[axis] ?? 0;
  }

  updateItemDimension(product: Product, axis: 'length' | 'width', value: number): void {
    const room = this.selectedRoom();
    if (!room) return;
    const p = this.project();
    if (!p) return;

    const rooms = p.rooms.map(r => {
      if (r.id !== room.id) return r;
      const selectedItems = r.selectedItems.map(item => {
        if (item.productId === product.id && item.tier === this.selectedTier()) {
          return {
            ...item,
            dimensions: { ...item.dimensions, [axis]: value },
          };
        }
        return item;
      });
      return { ...r, selectedItems };
    });
    this.projectService.updateProject(this.projectId(), { rooms });
  }

  getItemQty(productId: string): number {
    const room = this.selectedRoom();
    if (!room) return 1;
    const item = room.selectedItems.find(
      i => i.productId === productId && i.tier === this.selectedTier()
    );
    return item?.quantity ?? 1;
  }

  updateItemQty(product: Product, value: number): void {
    const room = this.selectedRoom();
    if (!room) return;
    const p = this.project();
    if (!p) return;

    const rooms = p.rooms.map(r => {
      if (r.id !== room.id) return r;
      const selectedItems = r.selectedItems.map(item => {
        if (item.productId === product.id && item.tier === this.selectedTier()) {
          return { ...item, quantity: value };
        }
        return item;
      });
      return { ...r, selectedItems };
    });
    this.projectService.updateProject(this.projectId(), { rooms });
  }

  getMaterialSpec(productId: string, tier: ProjectTier): string {
    const qt = this.qualityTiers.find(
      qt => qt.productId === productId && qt.tierName === tier
    );
    return qt?.materialSpec ?? '';
  }

  getRate(productId: string, tier: ProjectTier): string {
    const qt = this.qualityTiers.find(
      qt => qt.productId === productId && qt.tierName === tier
    );
    if (!qt) return '—';
    return `₹${qt.ratePerUnit.toLocaleString('en-IN')}`;
  }

  tierBadgeClass(tier: ProjectTier): string {
    const map: Record<string, string> = {
      Economy:  'bg-green-100 text-green-700 text-xs px-1.5 py-0.5 rounded-full',
      Standard: 'bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full',
      Premium:  'bg-purple-100 text-purple-700 text-xs px-1.5 py-0.5 rounded-full',
      Luxury:   'bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded-full',
    };
    return map[tier] ?? map['Standard'];
  }

  unitLabel(product: Product): string {
    return this.pricingService.unitLabel(product);
  }

  roomAmount(room: Room): number {
    return this._calcRoomAmount(room);
  }

  private _calcRoomAmount(room: Room): number {
    if (!room.selectedItems.length) return 0;
    let total = 0;
    for (const item of room.selectedItems) {
      const product = this.products.find(p => p.id === item.productId);
      const qt = this.qualityTiers.find(
        qt => qt.productId === item.productId && qt.tierName === item.tier
      );
      if (!product || !qt) continue;
      const result = this.pricingService.calcLineItem(
        product, qt, item.dimensions, item.quantity, []
      );
      total += result.lineTotal;
    }
    return total;
  }

  formatCurrency(amount: number): string {
    return this.pricingService.formatCurrency(amount);
  }

  openRoomEditPanel(event: Event, roomId: string): void {
    event.stopPropagation();
    const room = this.project()?.rooms.find(r => r.id === roomId);
    if (!room) return;
    this.editingRoomIdForPanel.set(roomId);
    this.editRoomName = room.name;
    this.editRoomLength = room.dimensions?.length ?? 0;
    this.editRoomWidth = room.dimensions?.width ?? 0;
    this.editLedRopeLength = room.ledRopeLength ??
      (room.dimensions ? 2 * ((room.dimensions.length ?? 0) + (room.dimensions.width ?? 0)) : 0);
    this.roomEditPanelOpen.set(true);
  }

  closeRoomEditPanel(): void {
    this.roomEditPanelOpen.set(false);
    this.editingRoomIdForPanel.set(null);
  }

  onDimensionChange(): void {
    // Auto-fill LED rope length when user changes dimensions
    if (this.editRoomLength > 0 && this.editRoomWidth > 0) {
      const perimeter = 2 * (this.editRoomLength + this.editRoomWidth);
      this.editLedRopeLength = perimeter;
    }
  }

  saveRoomEdit(): void {
    const roomId = this.editingRoomIdForPanel();
    const projectId = this.projectId();
    if (!roomId || !projectId) return;

    const name = this.editRoomName.trim();
    const length = this.editRoomLength;
    const width = this.editRoomWidth;
    const ledRope = this.editLedRopeLength > 0
      ? this.editLedRopeLength
      : (length > 0 && width > 0 ? 2 * (length + width) : 0);

    // Save name and dimensions
    const updates: Partial<Room> = {
      ...(name ? { name } : {}),
      dimensions: (length > 0 && width > 0) ? { length, width } : undefined,
      ledRopeLength: ledRope > 0 ? ledRope : undefined,
    };
    this.projectService.updateRoom(projectId, roomId, updates);

    // Auto-apply false ceiling and LED rope light
    const updatedProject = this.projectService.getProject(projectId);
    const updatedRoom = updatedProject?.rooms.find(r => r.id === roomId);
    if (updatedRoom) {
      this.autoApplyFalseCeiling(updatedRoom, projectId);
    }

    this.closeRoomEditPanel();
  }

  private autoApplyFalseCeiling(room: Room, projectId: string): void {
    const length = room.dimensions?.length ?? 0;
    const width = room.dimensions?.width ?? 0;
    const ledRope = room.ledRopeLength ?? 0;
    const tier = this.selectedTier();

    let selectedItems = [...room.selectedItems];

    if (length > 0 && width > 0) {
      // Add or update false ceiling
      const fcIndex = selectedItems.findIndex(i => i.productId === 'false-ceiling');
      const fcItem: RoomItem = {
        productId: 'false-ceiling',
        tier,
        dimensions: { length, width },
        quantity: 1,
        selectedAddonIds: [],
      };
      if (fcIndex >= 0) {
        selectedItems[fcIndex] = { ...selectedItems[fcIndex], dimensions: { length, width }, tier };
      } else {
        selectedItems = [...selectedItems, fcItem];
      }

      // Add or update LED rope light
      if (ledRope > 0) {
        const lrlIndex = selectedItems.findIndex(i => i.productId === 'led-rope-light');
        const lrlItem: RoomItem = {
          productId: 'led-rope-light',
          tier,
          dimensions: { length: ledRope, width: 1 },
          quantity: 1,
          selectedAddonIds: [],
        };
        if (lrlIndex >= 0) {
          selectedItems[lrlIndex] = { ...selectedItems[lrlIndex], dimensions: { length: ledRope, width: 1 }, tier };
        } else {
          selectedItems = [...selectedItems, lrlItem];
        }
      }
    } else {
      // Dimensions cleared — remove auto-added items
      selectedItems = selectedItems.filter(
        i => i.productId !== 'false-ceiling' && i.productId !== 'led-rope-light'
      );
    }

    this.projectService.updateRoom(projectId, room.id, { selectedItems });
  }

  goToPreview(): void {
    this.router.navigate(['/preview', this.projectId()]);
  }
}
