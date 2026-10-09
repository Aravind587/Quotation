import { Component, inject, signal, computed, Output, EventEmitter } from '@angular/core';
import { RouterLink, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { UiStateService } from '../../services/ui-state.service';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, CommonModule, IconComponent],
  styles: [`
    .nav-tab-active {
      background: #5c4a1e;
      color: white;
    }
    .nav-tab-inactive {
      color: #78716c;
    }
    .nav-tab-inactive:hover {
      color: #1c1917;
      background: #f5f5f4;
    }
    .btn-primary {
      background: #5c4a1e;
      color: white;
    }
    .btn-primary:hover {
      background: #6e5924;
    }
  `],
  template: `
    <header class="no-print bg-white border-b border-stone-200 sticky top-0 z-40">
      <div class="max-w-screen-xl mx-auto px-4 h-14 flex items-center gap-4">

        <!-- Logo -->
        <a routerLink="/projects" class="flex items-center gap-2.5 shrink-0">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center btn-primary"
               style="background:#5c4a1e">
            <span class="text-white text-sm font-bold">IQ</span>
          </div>
          <span class="font-semibold text-stone-800 text-sm hidden sm:block">InteriorCraft Studio</span>
        </a>

        <!-- Nav tabs -->
        <nav class="flex items-center gap-1 flex-1">
          <a routerLink="/projects"
             [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/projects') ? 'nav-tab-active' : 'nav-tab-inactive')">
            Projects
          </a>

          @if (isBuilderOrPreview()) {
            <a [routerLink]="['/builder', currentProjectId()]"
               [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/builder') ? 'nav-tab-active' : 'nav-tab-inactive')">
              Builder
            </a>
            <a [routerLink]="['/preview', currentProjectId()]"
               [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/preview') ? 'nav-tab-active' : 'nav-tab-inactive')">
              Preview
            </a>
          }

          <a routerLink="/settings"
             [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/settings') ? 'nav-tab-active' : 'nav-tab-inactive')">
            Settings
          </a>
        </nav>

        <!-- Right side: context-sensitive -->
        @if (isBuilder()) {
          <div class="flex items-center gap-2 shrink-0">
            <button class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium"
                    (click)="saveProject()">
              Save
            </button>

            <!-- Add Client button -->
            <button
              class="relative px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium flex items-center gap-1.5"
              (click)="uiState.openClientPanel()"
              title="Add Client">
              <app-icon name="User" [size]="14" />
              <span>Client</span>
              @if (currentProject()?.client?.name) {
                <span class="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-green-500"></span>
              }
            </button>

            <a [routerLink]="['/preview', currentProjectId()]"
               class="px-3 py-1.5 text-sm rounded-lg text-white font-medium transition-colors btn-primary"
               style="background:#5c4a1e">
              Preview
            </a>
          </div>
        } @else if (isPreview()) {
          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <a [routerLink]="['/builder', currentProjectId()]"
               class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium">
              ← Builder
            </a>

            <div class="w-px h-5 bg-stone-300 hidden sm:block"></div>

            <!-- Status pills -->
            @for (s of statuses; track s) {
              <button
                [class]="'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ' +
                  (currentProject()?.status === s
                    ? 'bg-stone-900 text-white border-transparent'
                    : 'border-stone-300 text-stone-600 hover:bg-stone-100')"
                (click)="setProjectStatus(s)">
                {{ s }}
              </button>
            }

            <div class="w-px h-5 bg-stone-300 hidden sm:block"></div>

            <!-- WhatsApp -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors"
              (click)="shareWhatsApp()">
              WhatsApp
            </button>

            <!-- Email -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              (click)="shareEmail()">
              Email
            </button>

            <!-- Print / PDF -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white transition-colors btn-primary"
              style="background:#5c4a1e"
              (click)="printPDF()">
              Print / PDF
            </button>
          </div>
        } @else {
          <button
            class="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold shrink-0 transition-colors btn-primary"
            style="background:#5c4a1e"
            (click)="newProject.emit()">
            <app-icon name="Plus" [size]="14" />
            New Project
          </button>
        }

      </div>
    </header>
  `,
})
export class NavbarComponent {
  @Output() newProject = new EventEmitter<void>();

  private router = inject(Router);
  private projectService = inject(ProjectService);
  uiState = inject(UiStateService);

  currentUrl = signal(this.router.url);

  statuses: Array<'Draft' | 'Sent' | 'Approved'> = ['Draft', 'Sent', 'Approved'];

  currentProject = computed(() => {
    const id = this.currentProjectId();
    return id ? this.projectService.getProject(id) : undefined;
  });

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentUrl.set((e as NavigationEnd).urlAfterRedirects ?? (e as NavigationEnd).url);
    });
  }

  isActive(path: string): boolean {
    return this.currentUrl().startsWith(path);
  }

  isBuilder(): boolean {
    return this.currentUrl().startsWith('/builder');
  }

  isPreview(): boolean {
    return this.currentUrl().startsWith('/preview');
  }

  isBuilderOrPreview(): boolean {
    return this.isBuilder() || this.isPreview();
  }

  currentProjectId(): string {
    const parts = this.currentUrl().split('/');
    return parts[2] ?? '';
  }

  saveProject(): void {
    const id = this.currentProjectId();
    if (id) {
      const project = this.projectService.getProject(id);
      if (project) {
        this.projectService.updateProject(id, { ...project });
      }
    }
  }

  setProjectStatus(status: 'Draft' | 'Sent' | 'Approved'): void {
    const id = this.currentProjectId();
    if (id) this.projectService.updateProject(id, { status });
  }

  shareWhatsApp(): void {
    const p = this.currentProject();
    if (!p) return;
    const text = `Quotation for ${p.name} (${p.tier} tier) - Ref: ${p.quotationNumber ?? 'Draft'}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  shareEmail(): void {
    const p = this.currentProject();
    if (!p) return;
    const subject = `Quotation for ${p.name}`;
    const body = `Dear Client,\n\nPlease find your interior quotation for "${p.name}" (${p.tier} tier).\n\nRef: ${p.quotationNumber ?? 'Draft'}\n\nRegards,\nInteriorCraft Studio`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  }

  printPDF(): void {
    window.print();
  }
}
