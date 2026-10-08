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
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <!-- Header -->
      <div class="mb-8">
        <a routerLink="/" class="btn-ghost mb-4 inline-flex">
          <app-icon name="ArrowLeft" [size]="16" />
          Back to Home
        </a>
        <h1 class="section-title">Product Categories</h1>
        <p class="text-stone-500 mt-2">Choose a category to browse and configure products</p>
      </div>

      <!-- Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
