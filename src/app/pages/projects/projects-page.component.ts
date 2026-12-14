import { Component, inject, signal, computed, DestroyRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { PricingService } from '../../services/pricing.service';
import { SettingsService } from '../../services/settings.service';
import { Project, ProjectTier, ProjectStatus, Product, QualityTier, Addon } from '../../models';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';
import addonsData from '../../data/addons.json';

@Component({
  selector: 'app-projects-page',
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
    .project-card {
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .project-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 28px -6px rgba(0, 0, 0, 0.08), 0 4px 12px -2px rgba(0, 0, 0, 0.04);
    }
    .overlay {
      background: rgba(18, 16, 14, 0.55);
      backdrop-filter: blur(4px);
    }
  `],
  template: `
    <div class="min-h-[calc(100vh-3.5rem)]">
      <div class="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] items-stretch">
        <aside class="bg-white border-b border-stone-200 p-3 lg:border-b-0 lg:border-r lg:min-h-[calc(100vh-3.5rem)] lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto">
          <p class="px-3 pt-2 pb-3 text-[10px] font-bold uppercase tracking-widest text-stone-400">Workspace</p>
          <nav class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            @for (tab of statusFilters; track tab.key) {
              <button
                type="button"
                [class]="'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ' +
                  (selectedStatus() === tab.key ? 'bg-amber-50 text-amber-950 font-semibold' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900')"
                (click)="selectedStatus.set(tab.key)">
                <span>{{ tab.label }}</span>
                <span [class]="'min-w-6 text-center px-1.5 py-0.5 rounded-full text-[10px] font-bold ' +
                  (selectedStatus() === tab.key ? 'bg-white text-amber-900' : 'bg-stone-100 text-stone-500')">
                  {{ getStatusCount(tab.key) }}
                </span>
              </button>
            }
          </nav>
          <div class="mt-3 pt-3 border-t border-stone-100">
            <button
              type="button"
              class="w-full px-3 py-2.5 rounded-xl text-left text-sm font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors"
              (click)="goToSettings()">
              Settings
            </button>
          </div>
        </aside>

        <section class="min-w-0 px-4 sm:px-6 py-6 lg:px-8 lg:py-8">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <div class="flex items-center gap-2 mb-1.5">
                <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span class="text-[10px] uppercase tracking-widest font-bold text-stone-500">Design Studio Portfolio</span>
              </div>
              <h1 class="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">Your Projects</h1>
              <p class="text-stone-500 text-sm mt-1">Select a project to continue, preview or create a new proposal.</p>
            </div>
            <div class="relative w-full sm:w-72 shrink-0">
              <input
                type="text"
                placeholder="Search projects or clients..."
                [(ngModel)]="searchQuery"
                class="w-full bg-white border border-stone-200 rounded-xl pl-9 pr-8 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 text-stone-800 shadow-sm" />
              <span class="absolute left-3 top-3 text-stone-400"><app-icon name="Search" [size]="15" /></span>
              @if (searchQuery) {
                <button (click)="searchQuery = ''" class="absolute right-3 top-3 text-stone-400 hover:text-stone-700" aria-label="Clear search">
                  <app-icon name="X" [size]="14" />
                </button>
              }
            </div>
          </div>

          <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
            <div class="bg-white rounded-xl p-3.5 border border-stone-200 shadow-sm">
              <p class="text-[10px] uppercase tracking-wider font-bold text-stone-400">Projects</p>
              <p class="text-xl font-bold text-stone-900 mt-1">{{ projectService.projects().length }}</p>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-stone-200 shadow-sm">
              <p class="text-[10px] uppercase tracking-wider font-bold text-stone-400">Drafts</p>
              <p class="text-xl font-bold text-stone-800 mt-1">{{ draftCount() }}</p>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-stone-200 shadow-sm">
              <p class="text-[10px] uppercase tracking-wider font-bold text-stone-400">In review</p>
              <p class="text-xl font-bold text-blue-700 mt-1">{{ sentCount() }}</p>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-stone-200 shadow-sm">
              <p class="text-[10px] uppercase tracking-wider font-bold text-stone-400">Approved</p>
              <p class="text-xl font-bold text-emerald-700 mt-1">{{ approvedCount() }}</p>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <button
              type="button"
              class="min-h-[255px] rounded-2xl border-2 border-dashed border-amber-800/30 bg-amber-50/50 hover:bg-amber-50 hover:border-amber-800/60 p-5 flex flex-col items-center justify-center text-center transition-all group"
              (click)="showModal.set(true)">
              <span class="w-12 h-12 rounded-2xl bg-amber-900 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                <app-icon name="Plus" [size]="23" />
              </span>
              <span class="mt-4 text-base font-bold text-stone-900">Create New Project</span>
              <span class="mt-1 text-xs text-stone-500">Start a fresh interior proposal</span>
              <span class="mt-4 px-4 py-2 rounded-lg text-xs font-semibold text-white btn-gold">Create project</span>
            </button>

            @for (project of filteredProjects(); track project.id) {
              <div class="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden flex flex-col project-card">

            <!-- Card Header Strip -->
            <div class="p-4 pb-3">
              <div class="flex items-start justify-between gap-3 mb-2">
                <div class="min-w-0 flex-1">
                  <h2 class="font-bold text-stone-900 text-base truncate" [title]="project.name">
                    {{ project.name }}
                  </h2>
                  <div class="flex items-center gap-1.5 text-xs text-stone-500 mt-0.5 flex-wrap">
                    @if (project.propertyType) {
                      <span class="font-semibold text-stone-700">{{ project.propertyType }}</span>
                      @if (project.carpetArea) {
                        <span>· {{ project.carpetArea }} sq. ft.</span>
                      }
                    } @else {
                      <span>Custom Property</span>
                    }
                  </div>
                </div>

                <!-- Status pill with glowing dot -->
                <span [class]="statusBadgeClass(project.status)">
                  <span class="w-1.5 h-1.5 rounded-full" [class]="statusDotClass(project.status)"></span>
                  <span>{{ project.status }}</span>
                </span>
              </div>

              <!-- Client summary line -->
              <div class="bg-stone-50 rounded-xl p-2.5 border border-stone-100 flex items-center justify-between text-xs mt-3">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-stone-400"><app-icon name="User" [size]="13" /></span>
                  <span class="text-stone-700 font-medium truncate">
                    {{ project.client?.name || 'No client assigned' }}
                  </span>
                </div>
                <span [class]="tierBadgeClass(project.tier)">{{ project.tier }}</span>
              </div>
            </div>

            <!-- Rooms chip row -->
            <div class="px-4 py-2 border-t border-stone-100 bg-stone-50/50 flex items-center justify-between text-xs text-stone-500">
              <span class="font-medium text-stone-600 truncate max-w-[65%]">
                {{ formatRoomNames(project) }}
              </span>
              <span class="text-[11px] font-semibold text-stone-400 shrink-0">
                {{ project.rooms.length }} Rooms · {{ totalItems(project) }} Items
              </span>
            </div>

            <!-- Card Footer: Total & Actions -->
            <div class="p-4 pt-3 mt-auto border-t border-stone-100">
              <div>
                <p class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Estimated Investment</p>
                <p class="text-lg font-bold text-stone-900">{{ formatCurrency(projectTotal(project)) }}</p>
              </div>
              <div class="flex items-center gap-1.5 mt-3">
                <button
                  class="flex-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-white shadow-sm transition-colors btn-gold"
                  (click)="openBuilder(project.id)">
                  Open Builder
                </button>
                <button
                  class="px-2.5 py-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors"
                  (click)="openPreview(project.id)"
                  [attr.aria-label]="'Preview ' + project.name"
                  title="Preview quotation">
                  <app-icon name="Eye" [size]="15" />
                </button>
                <button
                  class="px-2.5 py-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors"
                  (click)="duplicateProject(project.id)"
                  [attr.aria-label]="'Duplicate ' + project.name"
                  title="Duplicate project">
                  <app-icon name="Copy" [size]="14" />
                </button>
                <button
                  class="px-2.5 py-2 rounded-lg border border-stone-200 text-stone-500 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                  (click)="confirmDelete(project)"
                  [attr.aria-label]="'Delete ' + project.name"
                  title="Delete project">
                  <app-icon name="Trash2" [size]="14" />
                </button>
              </div>
            </div>

          </div>
            }
          </div>

          @if (filteredProjects().length === 0 && projectService.projects().length > 0) {
            <div class="text-center py-12 mt-4 bg-white rounded-2xl border border-stone-200 text-stone-400 text-sm">
              <p class="font-bold text-stone-700 text-base mb-1">No matching projects found</p>
              <p class="text-xs">Try another search or choose a different status from the menu.</p>
              <button (click)="resetFilters()" class="mt-4 px-4 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-50">
                Reset Filters
              </button>
            </div>
          }
      </section>
      </div>
    </div>

    <!-- NEW PROJECT MODAL -->
    @if (showModal()) {
      <div class="fixed inset-0 overlay flex items-center justify-center z-50 p-4"
           (click)="closeModal()">
        <div class="bg-white rounded-3xl p-6 sm:p-7 w-full max-w-lg shadow-2xl border border-stone-200"
             (click)="$event.stopPropagation()">

          <div class="flex items-center justify-between pb-4 border-b border-stone-200 mb-5">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-widest text-amber-800">New Interior Proposal</span>
              <h3 class="text-lg font-bold text-stone-900">Project Configuration</h3>
            </div>
            <button (click)="closeModal()" class="text-stone-400 hover:text-stone-700">
              <app-icon name="X" [size]="20" />
            </button>
          </div>

          <!-- Project Title -->
          <div class="space-y-4 mb-5">
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                Project Title <span class="text-red-500">*</span>
              </label>
              <input
                class="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                placeholder="e.g. Verma Residence, Tower 4 Oberoi Springs"
                [(ngModel)]="newProjectName"
                (keydown.enter)="createProject()"
                autofocus />
            </div>

            <!-- Property Layout Pills with visual selection -->
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                Property Layout &amp; Configuration
              </label>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                @for (pType of propertyOptions; track pType.name) {
                  <button
                    type="button"
                    [class]="'p-2.5 rounded-xl border text-left transition-all ' +
                      (newPropertyType === pType.name ? 'border-amber-700 bg-amber-50/60 shadow-sm' : 'border-stone-200 bg-white hover:bg-stone-50')"
                    (click)="selectPropertyType(pType)">
                    <p class="text-xs font-bold text-stone-900">{{ pType.name }}</p>
                    <p class="text-[10px] text-stone-400 mt-0.5 leading-tight">{{ pType.desc }}</p>
                  </button>
                }
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                  Area (sq ft)
                </label>
                <input
                  type="number"
                  min="100"
                  placeholder="e.g. 1150"
                  [(ngModel)]="newCarpetArea"
                  class="w-full border border-stone-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                  Design Consultant
                </label>
                <input
                  type="text"
                  placeholder="e.g. Neha Kapoor"
                  [(ngModel)]="newDesignerName"
                  class="w-full border border-stone-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400" />
              </div>
            </div>

            <!-- Quality Tier Specification selection -->
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                Select Quality Tier Package
              </label>
              <div class="grid grid-cols-2 gap-2">
                @for (tier of tierOptions; track tier.name) {
                  <button
                    type="button"
                    [class]="'p-3 rounded-xl border text-left transition-all ' +
                      (newProjectTier === tier.name ? 'border-amber-800 bg-amber-50/70 shadow-sm ring-1 ring-amber-800' : 'border-stone-200 bg-white hover:bg-stone-50')"
                    (click)="newProjectTier = tier.name">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold text-stone-900">{{ tier.name }}</span>
                      <span class="text-[10px] font-semibold text-stone-400">{{ tier.label }}</span>
                    </div>
                    <p class="text-[11px] text-stone-500 mt-1 line-clamp-1 leading-snug">{{ tier.spec }}</p>
                  </button>
                }
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex gap-3 pt-2">
            <button
              class="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-sm font-semibold hover:bg-stone-50 transition-colors"
              (click)="closeModal()">
              Cancel
            </button>
            <button
              class="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-50 btn-gold shadow-sm"
              [disabled]="!newProjectName.trim()"
              (click)="createProject()">
              Launch Builder →
            </button>
          </div>

        </div>
      </div>
    }

    <!-- Delete Confirm Modal -->
    @if (deleteTarget()) {
      <div class="fixed inset-0 overlay flex items-center justify-center z-50 p-4"
           (click)="deleteTarget.set(null)">
        <div class="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-stone-200"
             (click)="$event.stopPropagation()">
          <div class="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center mb-3">
            <app-icon name="Trash2" [size]="18" />
          </div>
          <h3 class="text-base font-bold text-stone-900 mb-1">Delete Project?</h3>
          <p class="text-stone-500 text-xs mb-5 leading-relaxed">
            "{{ deleteTarget()!.name }}" and all room calculations will be permanently deleted.
          </p>
          <div class="flex gap-3">
            <button
              class="flex-1 py-2 rounded-lg border border-stone-200 text-stone-700 text-xs font-semibold hover:bg-stone-50"
              (click)="deleteTarget.set(null)">
              Cancel
            </button>
            <button
              class="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
              (click)="doDelete()">
              Delete Project
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ProjectsPageComponent {
  projectService = inject(ProjectService);
  private pricingService = inject(PricingService);
  private settingsService = inject(SettingsService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  private readonly allProducts = productsData as Product[];
  private readonly allQualityTiers = qualityTiersData as QualityTier[];
  private readonly allAddons = addonsData as Addon[];

  showModal = signal(false);
  deleteTarget = signal<Project | null>(null);

  selectedStatus = signal<string>('all');
  searchQuery = '';

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const requestedStatus = params.get('status');
      if (requestedStatus && this.statusFilters.some(filter => filter.key === requestedStatus)) {
        this.selectedStatus.set(requestedStatus);
      }
    });
  }

  newProjectName = '';
  newProjectTier: ProjectTier = 'Standard';
  newPropertyType = '2 BHK';
  newCarpetArea: number | null = 950;
  newDesignerName = '';

  statusFilters = [
    { key: 'all', label: 'All Projects' },
    { key: 'Draft', label: 'Drafts' },
    { key: 'Sent', label: 'Sent' },
    { key: 'Approved', label: 'Approved' },
  ];

  propertyOptions = [
    { name: '1 BHK', desc: 'Compact Studio & 1-Bed' },
    { name: '2 BHK', desc: 'Standard 2-Bedroom Home' },
    { name: '3 BHK', desc: 'Spacious 3-Bedroom Flat' },
    { name: '4 BHK / Villa', desc: 'Luxury Duplex & Villa' },
    { name: 'Commercial', desc: 'Office / Studio Space' },
  ];

  get tierOptions(): Array<{ name: ProjectTier; label: string; spec: string }> {
    const builtIn = [
      { name: 'Economy', label: 'Essential', spec: '18mm HDF board & standard laminate' },
      { name: 'Standard', label: 'Popular', spec: '18mm MDF with imported laminate' },
      { name: 'Premium', label: 'Designer', spec: '18mm BWP Ply, acrylic finish & Hettich' },
      { name: 'Luxury', label: 'Bespoke', spec: 'Marine ply, Blum Austrian hardware & marble' },
    ];
    const custom = this.settingsService.settings().customQualityTiers ?? [];
    return [
      ...builtIn,
      ...custom.map(name => ({
        name,
        label: 'Custom',
        spec: `Custom finish rates configured for ${name}`,
      })),
    ];
  }

  filteredProjects = computed(() => {
    let list = this.projectService.projects();
    const status = this.selectedStatus();
    if (status !== 'all') {
      list = list.filter(p => p.status === status);
    }
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.client?.name && p.client.name.toLowerCase().includes(q)) ||
        (p.propertyType && p.propertyType.toLowerCase().includes(q))
      );
    }
    return list;
  });

  approvedCount = computed((): number => {
    return this.projectService.projects().filter(p => p.status === 'Approved').length;
  });

  sentCount = computed((): number => {
    return this.projectService.projects().filter(p => p.status === 'Sent').length;
  });

  draftCount = computed((): number => {
    return this.projectService.projects().filter(p => p.status === 'Draft').length;
  });

  getStatusCount(status: string): number {
    if (status === 'all') return this.projectService.projects().length;
    return this.projectService.projects().filter(p => p.status === status).length;
  }

  selectPropertyType(pType: { name: string; desc: string }): void {
    this.newPropertyType = pType.name;
    if (pType.name === '1 BHK') this.newCarpetArea = 550;
    else if (pType.name === '2 BHK') this.newCarpetArea = 950;
    else if (pType.name === '3 BHK') this.newCarpetArea = 1350;
    else if (pType.name === '4 BHK / Villa') this.newCarpetArea = 2200;
    else this.newCarpetArea = 800;
  }

  tierBadgeClass(tier: ProjectTier): string {
    const map: Record<ProjectTier, string> = {
      Economy:  'bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] px-2 py-0.5 rounded-full font-bold',
      Standard: 'bg-blue-50 text-blue-800 border border-blue-200 text-[10px] px-2 py-0.5 rounded-full font-bold',
      Premium:  'bg-purple-50 text-purple-800 border border-purple-200 text-[10px] px-2 py-0.5 rounded-full font-bold',
      Luxury:   'bg-amber-50 text-amber-900 border border-amber-300 text-[10px] px-2 py-0.5 rounded-full font-bold',
    };
    return map[tier] ?? map['Standard'];
  }

  statusBadgeClass(status: ProjectStatus): string {
    const map: Record<ProjectStatus, string> = {
      Draft:    'bg-stone-100 text-stone-700 border border-stone-200 text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1.5',
      Sent:     'bg-blue-50 text-blue-700 border border-blue-200 text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1.5',
      Approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1.5',
    };
    return map[status] ?? map['Draft'];
  }

  statusDotClass(status: ProjectStatus): string {
    const map: Record<ProjectStatus, string> = {
      Draft:    'bg-stone-400',
      Sent:     'bg-blue-500 animate-pulse',
      Approved: 'bg-emerald-500',
    };
    return map[status] ?? 'bg-stone-400';
  }

  formatRoomNames(project: Project): string {
    const names = project.woodworkScope?.rooms?.length
      ? project.woodworkScope.rooms.map(r => r.name)
      : (project.rooms || []).map(r => r.name);
    if (!names.length) return 'No rooms';
    if (names.length <= 3) return names.join(', ');
    return `${names.slice(0, 3).join(', ')} + ${names.length - 3} more`;
  }

  totalItems(project: Project): number {
    if (project.woodworkScope) {
      const wwItems = project.woodworkScope.rooms.reduce(
        (sum, r) => sum + r.groups.reduce((gs, g) => gs + g.items.length, 0),
        0
      );
      const accItems = project.scopes?.accessories && project.accessoryScope
        ? project.accessoryScope.items.filter(i => (i.quantity || 0) > 0).length
        : 0;
      return wwItems + accItems;
    }
    return project.rooms.reduce((sum, r) => sum + r.selectedItems.length, 0);
  }

  projectTotal(project: Project): number {
    if (project.woodworkScope || project.falseCeilingScope || project.manualWorksScope || project.appliancesScope || project.othersScope) {
      const combined = this.pricingService.calcCombinedProjectTotals(project);
      return combined.combinedGrandTotal;
    }

    let total = 0;
    for (const room of project.rooms) {
      for (const item of room.selectedItems) {
        const product = this.allProducts.find(p => p.id === item.productId);
        const qt = this.allQualityTiers.find(
          q => q.productId === item.productId && q.tierName === item.tier
        );
        const itemAddons = (item.selectedAddonIds || [])
          .map(id => this.allAddons.find(a => a.id === id))
          .filter((a): a is Addon => !!a);

        if (product) {
          const result = this.pricingService.calcLineItem(
            product, qt ?? null, item.dimensions, item.quantity, itemAddons
          );
          total += result.lineTotal;
        } else {
          // Custom product
          let qty = 1;
          if (item.customUnitType === 'per_sqft') {
            qty = (item.dimensions.length || 0) * (item.dimensions.width || 0);
          } else if (item.customUnitType === 'per_rft') {
            qty = item.dimensions.length || 0;
          } else {
            qty = item.quantity || 1;
          }
          const unitRate = item.customPrice ?? 0;
          const addonTotal = itemAddons.reduce((sum, a) => sum + (a.price || 0), 0);
          total += qty * unitRate + addonTotal;
        }
      }
    }
    return total;
  }

  formatCurrency(amount: number): string {
    return this.pricingService.formatCurrency(amount);
  }

  formatDate(iso: string): string {
    try {
      return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return iso;
    }
  }

  openBuilder(id: string): void {
    this.router.navigate(['/builder', id]);
  }

  goToSettings(): void {
    this.router.navigate(['/settings']);
  }

  openPreview(id: string): void {
    this.router.navigate(['/preview', id]);
  }

  duplicateProject(id: string): void {
    const duplicate = this.projectService.duplicateProject(id);
    if (!duplicate) {
      console.error(`Unable to duplicate project "${id}" because it no longer exists.`);
      return;
    }
    this.openBuilder(duplicate.id);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.newProjectName = '';
    this.newProjectTier = 'Standard';
    this.newPropertyType = '2 BHK';
    this.newCarpetArea = 950;
    this.newDesignerName = '';
  }

  resetFilters(): void {
    this.selectedStatus.set('all');
    this.searchQuery = '';
  }

  private getDefaultRoomsForType(type: string): string[] {
    switch (type) {
      case '1 BHK':
        return ['Living Room', 'Master Bedroom', 'Kitchen', 'Bathroom', 'Balcony'];
      case '2 BHK':
        return ['Living Room', 'Master Bedroom', 'Kids Bedroom', 'Kitchen', 'Dining Room', 'Master Bathroom', 'Common Bathroom', 'Balcony'];
      case '3 BHK':
        return ['Living Room', 'Master Bedroom', 'Kids Bedroom', 'Guest Bedroom', 'Kitchen', 'Dining Room', 'Master Bathroom', 'Kids Bathroom', 'Common Bathroom', 'Balcony'];
      case '4 BHK / Villa':
        return ['Living Room', 'Dining Room', 'Master Bedroom', 'Bedroom 2', 'Bedroom 3', 'Family Lounge', 'Modular Kitchen', 'Foyer / Entry', 'Bathrooms', 'Balcony'];
      case 'Commercial':
        return ['Reception & Waiting', 'Executive Cabin', 'Workstation Area', 'Conference Room', 'Pantry', 'Restrooms'];
      default:
        return ['Living Room', 'Master Bedroom', 'Kitchen', 'Kids Bedroom', 'Bathroom'];
    }
  }

  createProject(): void {
    if (!this.newProjectName.trim()) return;
    const roomNames = this.getDefaultRoomsForType(this.newPropertyType);
    const project = this.projectService.createProject(
      this.newProjectName.trim(),
      this.newProjectTier,
      {
        propertyType: this.newPropertyType,
        carpetArea: this.newCarpetArea ? Number(this.newCarpetArea) : undefined,
        roomNames,
      }
    );
    if (this.newDesignerName.trim()) {
      this.projectService.updateProject(project.id, {
        client: {
          name: '',
          phone: '',
          email: '',
          address: '',
          designerName: this.newDesignerName.trim()
        }
      });
    }
    this.closeModal();
    this.router.navigate(['/builder', project.id]);
  }

  confirmDelete(project: Project): void {
    this.deleteTarget.set(project);
  }

  doDelete(): void {
    const target = this.deleteTarget();
    if (target) {
      this.projectService.deleteProject(target.id);
    }
    this.deleteTarget.set(null);
  }
}
