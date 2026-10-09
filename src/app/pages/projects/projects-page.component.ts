import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { PricingService } from '../../services/pricing.service';
import { Project, ProjectTier, Product, QualityTier } from '../../models';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';

@Component({
  selector: 'app-projects-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  styles: [`
    .card-border { border-left: 4px solid #5c4a1e; }
    .btn-olive { background: #5c4a1e; color: white; }
    .btn-olive:hover { background: #6e5924; }
    .overlay { background: rgba(0,0,0,0.4); }
  `],
  template: `
    <div class="px-6 py-8 max-w-6xl mx-auto">

      <!-- Page header -->
      <h1 class="text-2xl font-bold text-stone-800">Projects</h1>
      <p class="text-stone-500 text-sm mt-1">Create a project for each client or property.</p>

      <!-- Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">

        <!-- Empty state -->
        @if (projectService.projects().length === 0) {
          <div class="col-span-full flex flex-col items-center justify-center py-16 text-center">
            <div class="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
                 style="background:#f5f0e8">
              <app-icon name="Briefcase" [size]="32" style="color:#5c4a1e" />
            </div>
            <p class="text-stone-700 font-semibold text-lg mb-1">No projects yet</p>
            <p class="text-stone-400 text-sm mb-5">Create your first interior quotation project to get started.</p>
            <button
              class="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-colors"
              style="background:#5c4a1e"
              (click)="showModal.set(true)">
              <app-icon name="Plus" [size]="14" />
              New Project
            </button>
          </div>
        }

        <!-- Existing project cards -->
        @for (project of projectService.projects(); track project.id) {
          <div class="bg-white rounded-xl p-5 card-border shadow-card flex flex-col gap-3">

            <!-- Name + tier -->
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-semibold text-stone-800 text-base truncate">{{ project.name }}</h2>
              <span [class]="tierBadgeClass(project.tier)">{{ project.tier }}</span>
            </div>

            <!-- Stats -->
            <div class="text-xs text-stone-500 flex items-center gap-3">
              <span>{{ project.rooms.length }} ROOMS</span>
              <span>/</span>
              <span>{{ totalItems(project) }} ITEMS</span>
              <span>/</span>
              <span>{{ formatCurrency(projectTotal(project)) }}</span>
            </div>

            <!-- Date -->
            <div class="flex items-center gap-1.5 text-xs text-stone-400">
              <app-icon name="Clock" [size]="12" />
              <span>{{ formatDate(project.createdAt) }}</span>
            </div>

            <!-- Actions -->
            <div class="flex items-center gap-2 mt-auto pt-1">
              <button
                class="flex-1 py-2 rounded-lg text-sm font-semibold text-white btn-olive transition-colors"
                (click)="openBuilder(project.id)">
                Open Builder →
              </button>
              <button
                class="p-2 rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                (click)="confirmDelete(project)"
                title="Delete project">
                <app-icon name="Trash2" [size]="14" />
              </button>
            </div>

          </div>
        }

        <!-- New Project card -->
        <div
          class="border-2 border-dashed border-stone-300 rounded-xl bg-white p-5 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-stone-400 transition-colors min-h-[160px]"
          (click)="showModal.set(true)">
          <div class="text-stone-300">
            <app-icon name="Plus" [size]="32" />
          </div>
          <span class="text-stone-500 text-sm font-medium">New Project</span>
        </div>

      </div>
    </div>

    <!-- New Project Modal -->
    @if (showModal()) {
      <div class="fixed inset-0 overlay flex items-center justify-center z-50"
           (click)="closeModal()">
        <div class="bg-white rounded-2xl p-6 w-full max-w-sm mx-4 shadow-xl"
             (click)="$event.stopPropagation()">

          <h3 class="text-lg font-bold text-stone-800 mb-4">New Project</h3>

          <div class="mb-4">
            <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">
              Project Name
            </label>
            <input
              class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
              style="focus-ring-color: #5c4a1e"
              placeholder="e.g. Sharma Residence, 2BHK Andheri"
              [(ngModel)]="newProjectName"
              (keydown.enter)="createProject()"
              autofocus />
          </div>

          <div class="mb-6">
            <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">
              Quality Tier
            </label>
            <div class="flex gap-2 flex-wrap">
              @for (tier of tiers; track tier) {
                <button
                  [class]="'px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ' +
                    (newProjectTier === tier ? 'border-transparent text-white btn-olive' : 'border-stone-200 text-stone-600 hover:bg-stone-50')"
                  [style]="newProjectTier === tier ? 'background:#5c4a1e' : ''"
                  (click)="newProjectTier = tier">
                  {{ tier }}
                </button>
              }
            </div>
          </div>

          <div class="flex gap-3">
            <button
              class="flex-1 py-2 rounded-lg border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50 transition-colors"
              (click)="closeModal()">
              Cancel
            </button>
            <button
              class="flex-1 py-2 rounded-lg text-sm font-semibold text-white btn-olive transition-colors disabled:opacity-50"
              style="background:#5c4a1e"
              [disabled]="!newProjectName.trim()"
              (click)="createProject()">
              Create
            </button>
          </div>

        </div>
      </div>
    }

    <!-- Delete Confirm Modal -->
    @if (deleteTarget()) {
      <div class="fixed inset-0 overlay flex items-center justify-center z-50"
           (click)="deleteTarget.set(null)">
        <div class="bg-white rounded-2xl p-6 w-full max-w-sm mx-4 shadow-xl"
             (click)="$event.stopPropagation()">
          <h3 class="text-lg font-bold text-stone-800 mb-2">Delete Project?</h3>
          <p class="text-stone-500 text-sm mb-6">
            "{{ deleteTarget()!.name }}" will be permanently deleted. This cannot be undone.
          </p>
          <div class="flex gap-3">
            <button
              class="flex-1 py-2 rounded-lg border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50"
              (click)="deleteTarget.set(null)">
              Cancel
            </button>
            <button
              class="flex-1 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              (click)="doDelete()">
              Delete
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
  private router = inject(Router);

  private readonly allProducts = productsData as Product[];
  private readonly allQualityTiers = qualityTiersData as QualityTier[];

  showModal = signal(false);
  deleteTarget = signal<Project | null>(null);

  newProjectName = '';
  newProjectTier: ProjectTier = 'Standard';

  tiers: ProjectTier[] = ['Economy', 'Standard', 'Premium', 'Luxury'];

  tierBadgeClass(tier: ProjectTier): string {
    const map: Record<ProjectTier, string> = {
      Economy:  'bg-green-100 text-green-700 text-xs px-2 py-0.5 rounded-full font-medium',
      Standard: 'bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-medium',
      Premium:  'bg-purple-100 text-purple-700 text-xs px-2 py-0.5 rounded-full font-medium',
      Luxury:   'bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full font-medium',
    };
    return map[tier] ?? map['Standard'];
  }

  totalItems(project: Project): number {
    return project.rooms.reduce((sum, r) => sum + r.selectedItems.length, 0);
  }

  projectTotal(project: Project): number {
    let total = 0;
    for (const room of project.rooms) {
      for (const item of room.selectedItems) {
        const product = this.allProducts.find(p => p.id === item.productId);
        const qt = this.allQualityTiers.find(
          qt => qt.productId === item.productId && qt.tierName === item.tier
        );
        if (!product || !qt) continue;
        const result = this.pricingService.calcLineItem(
          product, qt, item.dimensions, item.quantity, []
        );
        total += result.lineTotal;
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

  closeModal(): void {
    this.showModal.set(false);
    this.newProjectName = '';
    this.newProjectTier = 'Standard';
  }

  createProject(): void {
    if (!this.newProjectName.trim()) return;
    const project = this.projectService.createProject(this.newProjectName.trim(), this.newProjectTier);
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
