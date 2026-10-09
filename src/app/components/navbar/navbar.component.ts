import { Component, inject, signal, Output, EventEmitter } from '@angular/core';
import { RouterLink, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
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
            <a [routerLink]="['/preview', currentProjectId()]"
               class="px-3 py-1.5 text-sm rounded-lg text-white font-medium transition-colors btn-primary"
               style="background:#5c4a1e">
              Preview
            </a>
          </div>
        } @else if (isPreview()) {
          <div class="flex items-center gap-2 shrink-0">
            <a [routerLink]="['/builder', currentProjectId()]"
               class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium">
              ← Back to Builder
            </a>
            <button class="px-3 py-1.5 text-sm rounded-lg text-white font-medium transition-colors btn-primary"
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

  currentUrl = signal(this.router.url);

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

  printPDF(): void {
    window.print();
  }
}
