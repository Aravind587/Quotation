import { Component, Output, EventEmitter, inject, signal, HostListener } from '@angular/core';
import { RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CartService } from '../../services/cart.service';
import { IconComponent } from '../../shared/icon.component';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule, IconComponent],
  template: `
    <nav [class]="'no-print fixed top-0 left-0 right-0 z-40 transition-all duration-200 ' + (scrolled() ? 'bg-white/95 backdrop-blur-sm shadow-md' : 'bg-white/80 backdrop-blur-sm')">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">
          <!-- Logo -->
          <a routerLink="/" class="flex items-center gap-2.5">
            <div class="w-9 h-9 bg-brand-500 rounded-xl flex items-center justify-center shadow-sm">
              <span class="text-white font-bold text-lg font-display">IQ</span>
            </div>
            <div class="hidden sm:block">
              <span class="font-display font-bold text-lg text-stone-800">InteriorQuote</span>
            </div>
          </a>

          <!-- Desktop nav -->
          <div class="hidden md:flex items-center gap-1">
            @for (link of navLinks; track link.to) {
              <a [routerLink]="link.to"
                 [class]="'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ' + (isActive(link.to) ? 'text-brand-600 bg-brand-50' : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100')">
                <app-icon [name]="link.icon" [size]="16" />
                {{ link.label }}
              </a>
            }
          </div>

          <!-- Cart button -->
          <div class="flex items-center gap-2">
            <button (click)="emitCartOpen()"
                    class="relative flex items-center gap-2 px-3 py-2 rounded-xl bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600 transition-colors shadow-sm">
              <app-icon name="ShoppingCart" [size]="18" />
              <span class="hidden sm:inline">My Quote</span>
              @if (cart.itemCount() > 0) {
                <span class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold cart-badge-pop">
                  {{ cart.itemCount() }}
                </span>
              }
            </button>

            <!-- Mobile menu button -->
            <button (click)="mobileOpen.set(!mobileOpen())"
                    class="md:hidden p-2 rounded-lg text-stone-600 hover:bg-stone-100">
              @if (mobileOpen()) {
                <app-icon name="X" [size]="20" />
              } @else {
                <app-icon name="Menu" [size]="20" />
              }
            </button>
          </div>
        </div>

        <!-- Mobile menu -->
        @if (mobileOpen()) {
          <div class="md:hidden pb-3 border-t border-stone-100 pt-2">
            @for (link of navLinks; track link.to) {
              <a [routerLink]="link.to"
                 (click)="mobileOpen.set(false)"
                 [class]="'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ' + (isActive(link.to) ? 'text-brand-600 bg-brand-50' : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100')">
                <app-icon [name]="link.icon" [size]="16" />
                {{ link.label }}
              </a>
            }
          </div>
        }
      </div>
    </nav>
    <div class="h-16"></div>
  `,
})
export class NavbarComponent {
  @Output() cartOpen = new EventEmitter<void>();
  cart = inject(CartService);
  private router = inject(Router);

  scrolled = signal(false);
  mobileOpen = signal(false);

  navLinks = [
    { to: '/', label: 'Home', icon: 'Home' },
    { to: '/categories', label: 'Browse', icon: 'Grid3X3' },
    { to: '/cart', label: 'My Quote', icon: 'FileText' },
    { to: '/builder', label: 'Quick Builder', icon: 'Calculator' },
  ];

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe(() => {
      this.mobileOpen.set(false);
    });
  }

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 10);
  }

  isActive(to: string): boolean {
    if (to === '/') return this.router.url === '/';
    return this.router.url.startsWith(to);
  }

  emitCartOpen() {
    this.cartOpen.emit();
  }
}
