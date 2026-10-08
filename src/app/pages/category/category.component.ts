import { Component, Input, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductCardComponent } from '../../components/product-card/product-card.component';
import { IconComponent } from '../../shared/icon.component';
import categoriesData from '../../data/categories.json';
import productsData from '../../data/products.json';
import { Category, Product } from '../../models';

@Component({
  selector: 'app-category',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, ProductCardComponent, IconComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <!-- Back -->
      <a routerLink="/categories" class="btn-ghost mb-6 inline-flex">
        <app-icon name="ArrowLeft" [size]="16" />
        All Categories
      </a>

      @if (category()) {
        <!-- Category header -->
        <div class="flex items-center gap-4 mb-8">
          <div [class]="'w-16 h-16 rounded-2xl bg-gradient-to-br ' + category()!.gradient + ' flex items-center justify-center text-white shadow-md'">
            <app-icon [name]="category()!.icon" [size]="32" />
          </div>
          <div>
            <h1 class="section-title">{{ category()!.name }}</h1>
            <p class="text-stone-500 mt-1">{{ category()!.description }}</p>
          </div>
        </div>

        <!-- Search -->
        @if (categoryProducts().length > 4) {
          <div class="relative mb-6 max-w-sm">
            <app-icon name="Search" [size]="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input type="text" class="input-field pl-9"
                   placeholder="Search products..."
                   [value]="search()"
                   (input)="search.set($any($event).target.value)" />
          </div>
        }

        <!-- Products grid -->
        @if (filtered().length > 0) {
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            @for (product of filtered(); track product.id) {
              <app-product-card [product]="product" />
            }
          </div>
        } @else {
          <div class="text-center py-16 text-stone-500">
            <app-icon name="Search" [size]="40" class="mx-auto mb-3 opacity-30" />
            <p>No products match "{{ search() }}"</p>
          </div>
        }
      } @else {
        <div class="text-center py-20 text-stone-500">
          <p>Category not found.</p>
          <a routerLink="/categories" class="btn-primary mt-4 inline-flex">Browse All Categories</a>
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
}
