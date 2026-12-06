import { Component, Input, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductCardComponent } from '../../components/product-card/product-card.component';
import { IconComponent } from '../../shared/icon.component';
import categoriesData from '../../data/categories.json';
import productsData from '../../data/products.json';
import { Category, Product } from '../../models';

const GRADIENT_MAP: Record<string, string> = {
  'from-orange-400 to-red-500':   'from-orange-400 to-red-500',
  'from-purple-400 to-indigo-500':'from-purple-400 to-indigo-500',
  'from-teal-400 to-cyan-500':    'from-teal-400 to-cyan-500',
  'from-pink-400 to-rose-500':    'from-pink-400 to-rose-500',
  'from-blue-400 to-sky-500':     'from-blue-400 to-sky-500',
  'from-amber-400 to-yellow-500': 'from-amber-400 to-yellow-500',
};

@Component({
  selector: 'app-category',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, ProductCardComponent, IconComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      @if (category()) {
        <!-- Breadcrumb -->
        <button (click)="goBack()" class="btn-ghost mb-6 text-stone-500 hover:text-stone-700">
          <app-icon name="ChevronLeft" [size]="16" /> All Categories
        </button>

        <!-- Header -->
        <div class="mb-8">
          <h1 class="section-title mb-2">{{ category()!.name }}</h1>
          <p class="text-stone-500 text-lg">{{ category()!.description }}</p>
        </div>

        <!-- Search -->
        @if (categoryProducts().length > 4) {
          <div class="relative mb-6 max-w-sm">
            <app-icon name="Search" [size]="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input type="text"
                   class="input-field pl-9"
                   placeholder="Search products…"
                   [value]="search()"
                   (input)="search.set($any($event).target.value)" />
          </div>
        }

        <!-- Products grid -->
        @if (filtered().length > 0) {
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            @for (product of filtered(); track product.id) {
              <app-product-card [product]="product" />
            }
          </div>
        } @else {
          <div class="text-center py-16 text-stone-400">
            <p class="text-lg font-medium">No products found</p>
            <button (click)="search.set('')" class="mt-4 btn-ghost">Clear search</button>
          </div>
        }

      } @else {
        <div class="max-w-7xl mx-auto px-4 py-16 text-center">
          <h2 class="font-display text-2xl font-bold text-stone-800 mb-3">Category not found</h2>
          <a routerLink="/categories" class="btn-primary inline-flex">Browse All Categories</a>
        </div>
      }
    </div>
  `,
})
export class CategoryComponent {
  @Input() categoryId!: string;

  search = signal('');

  category = computed(() =>
    (categoriesData as Category[]).find(c => c.id === this.categoryId)
  );

  categoryProducts = computed(() =>
    (productsData as Product[]).filter(p => p.categoryId === this.categoryId)
  );

  filtered = computed(() => {
    const q = this.search().toLowerCase();
    if (!q) return this.categoryProducts();
    return this.categoryProducts().filter(p =>
      p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  });

  goBack() {
    history.back();
  }
}
