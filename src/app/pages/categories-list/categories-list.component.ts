import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CategoryCardComponent } from '../../components/category-card/category-card.component';
import { IconComponent } from '../../shared/icon.component';
import categoriesData from '../../data/categories.json';
import { Category } from '../../models';

@Component({
  selector: 'app-categories-list',
  standalone: true,
  imports: [RouterLink, CommonModule, CategoryCardComponent, IconComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      <!-- Breadcrumb -->
      <a routerLink="/" class="btn-ghost mb-6 text-stone-500 hover:text-stone-700 inline-flex">
        <app-icon name="ChevronLeft" [size]="16" /> Home
      </a>

      <!-- Header -->
      <div class="mb-8">
        <h1 class="section-title mb-2">Product Categories</h1>
        <p class="text-stone-500 text-lg">Choose a category to explore products and get a quotation.</p>
      </div>

      <!-- Grid -->
      <div class="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
        @for (cat of categories; track cat.id) {
          <app-category-card [category]="cat" />
        }
      </div>
    </div>
  `,
})
export class CategoriesListComponent {
  categories = categoriesData as Category[];
}
