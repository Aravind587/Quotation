import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Category } from '../../models';
import { IconComponent } from '../../shared/icon.component';

const GRADIENT_MAP: Record<string, string> = {
  'from-orange-400 to-red-500':   'bg-gradient-to-br from-orange-400 to-red-500',
  'from-purple-400 to-indigo-500':'bg-gradient-to-br from-purple-400 to-indigo-500',
  'from-teal-400 to-cyan-500':    'bg-gradient-to-br from-teal-400 to-cyan-500',
  'from-pink-400 to-rose-500':    'bg-gradient-to-br from-pink-400 to-rose-500',
  'from-blue-400 to-sky-500':     'bg-gradient-to-br from-blue-400 to-sky-500',
  'from-amber-400 to-yellow-500': 'bg-gradient-to-br from-amber-400 to-yellow-500',
};

@Component({
  selector: 'app-category-card',
  standalone: true,
  imports: [RouterLink, CommonModule, IconComponent],
  template: `
    <a [routerLink]="['/categories', category.id]"
       class="card group text-left hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1 block">
      <!-- Icon block -->
      <div [class]="gradientClass + ' p-6 flex items-center justify-center'">
        <app-icon [name]="category.icon" [size]="40" class="text-white drop-shadow" />
      </div>
      <!-- Text -->
      <div class="p-4">
        <h3 class="font-display font-semibold text-stone-800 text-lg leading-snug">
          {{ category.name }}
        </h3>
        <p class="text-stone-500 text-sm mt-1 leading-relaxed">
          {{ category.description }}
        </p>
        <div class="flex items-center gap-1 text-brand-500 text-sm font-semibold mt-3 group-hover:gap-2 transition-all">
          Explore <app-icon name="ArrowRight" [size]="14" />
        </div>
      </div>
    </a>
  `,
})
export class CategoryCardComponent {
  @Input() category!: Category;

  get gradientClass(): string {
    return GRADIENT_MAP[this.category?.gradient] ?? 'bg-gradient-to-br from-stone-400 to-stone-600';
  }
}
