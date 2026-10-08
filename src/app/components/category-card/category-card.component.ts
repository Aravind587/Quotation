import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Category } from '../../models';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-category-card',
  standalone: true,
  imports: [RouterLink, CommonModule, IconComponent],
  template: `
    <a [routerLink]="['/categories', category.id]"
       class="card group cursor-pointer hover:shadow-card-hover transition-all duration-200 hover:-translate-y-1">
      <!-- Gradient header -->
      <div [class]="'h-28 bg-gradient-to-br ' + category.gradient + ' flex items-center justify-center relative overflow-hidden'">
        <div class="absolute inset-0 bg-black/10"></div>
        <div class="relative text-white">
          <app-icon [name]="category.icon" [size]="48" />
        </div>
      </div>
      <!-- Content -->
      <div class="p-4">
        <h3 class="font-display font-semibold text-stone-800 text-lg group-hover:text-brand-600 transition-colors">
          {{ category.name }}
        </h3>
        <p class="text-stone-500 text-sm mt-1 leading-relaxed">{{ category.description }}</p>
        <div class="flex items-center gap-1 mt-3 text-brand-500 text-sm font-medium">
          <span>Explore</span>
          <app-icon name="ArrowRight" [size]="14" />
        </div>
      </div>
    </a>
  `,
})
export class CategoryCardComponent {
  @Input() category!: Category;
}
