import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CategoryCardComponent } from '../../components/category-card/category-card.component';
import { IconComponent } from '../../shared/icon.component';
import categoriesData from '../../data/categories.json';
import settingsData from '../../data/settings.json';
import { Category, Settings } from '../../models';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, CommonModule, CategoryCardComponent, IconComponent],
  template: `
    <div class="min-h-screen">
      <!-- Hero Section -->
      <section class="relative overflow-hidden bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 text-white">
        <!-- Decorative blobs -->
        <div class="absolute top-20 left-20 w-64 h-64 bg-brand-500/20 rounded-full blur-3xl pointer-events-none"></div>
        <div class="absolute bottom-20 right-20 w-80 h-80 bg-brand-400/10 rounded-full blur-3xl pointer-events-none"></div>

        <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 lg:py-32">
          <div class="max-w-3xl">
            <span class="badge bg-brand-500/20 text-brand-300 mb-4 inline-block">
              ✦ Instant Interior Quotation Tool
            </span>
            <h1 class="font-display text-5xl lg:text-6xl font-bold leading-tight mb-6">
              Design Your Dream Interior.
              <span class="gradient-text block mt-2">Get a Quote Instantly.</span>
            </h1>
            <p class="text-stone-300 text-xl leading-relaxed mb-8 max-w-2xl">
              Browse products, pick quality tiers, configure dimensions — and generate a
              detailed professional quotation in minutes.
            </p>
            <div class="flex flex-wrap gap-4">
              <a routerLink="/categories" class="btn-primary text-base px-7 py-3.5">
                <app-icon name="ArrowRight" [size]="20" />
                Browse Categories
              </a>
              <a routerLink="/builder" class="btn-secondary text-base px-7 py-3.5 border-stone-500 text-stone-200 hover:bg-stone-800">
                <app-icon name="Calculator" [size]="20" />
                Quick Builder
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- Features -->
      <section class="bg-white py-16 border-b border-stone-100">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-6">
            @for (feat of features; track feat.title) {
              <div class="text-center p-4">
                <div class="w-12 h-12 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-brand-500">
                  <app-icon [name]="feat.icon" [size]="24" />
                </div>
                <h3 class="font-semibold text-stone-800 text-sm">{{ feat.title }}</h3>
                <p class="text-stone-500 text-xs mt-1">{{ feat.desc }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Categories Grid -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div class="text-center mb-10">
          <h2 class="section-title">Browse by Category</h2>
          <p class="text-stone-500 mt-3 max-w-xl mx-auto">
            Choose from {{ categories.length }} product categories to build your quotation
          </p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          @for (cat of categories; track cat.id) {
            <app-category-card [category]="cat" />
          }
        </div>
        <div class="text-center mt-10">
          <a routerLink="/categories" class="btn-secondary">
            View All Categories
            <app-icon name="ArrowRight" [size]="16" />
          </a>
        </div>
      </section>

      <!-- CTA Banner -->
      <section class="bg-brand-500 text-white py-16">
        <div class="max-w-4xl mx-auto px-4 text-center">
          <h2 class="font-display text-4xl font-bold mb-4">Ready to Start Your Project?</h2>
          <p class="text-brand-100 text-lg mb-8">
            Configure products, customise every detail, and download a professional PDF quotation — all for free.
          </p>
          <a routerLink="/categories" class="inline-flex items-center gap-2 bg-white text-brand-600 font-bold px-8 py-4 rounded-2xl hover:bg-brand-50 transition-colors shadow-lg">
            Get Started Now
            <app-icon name="ArrowRight" [size]="18" />
          </a>
        </div>
      </section>

      <!-- Footer -->
      <footer class="bg-stone-900 text-stone-400 py-10">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div class="flex items-center justify-center gap-2 mb-3">
            <div class="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
              <span class="text-white font-bold text-sm font-display">IQ</span>
            </div>
            <span class="font-display font-semibold text-stone-300">{{ settings.companyName }}</span>
          </div>
          <p class="text-sm">{{ settings.companyAddress }}</p>
          <p class="text-sm mt-1">{{ settings.companyPhone }} &nbsp;|&nbsp; {{ settings.companyEmail }}</p>
          <p class="text-xs mt-4 text-stone-600">© {{ year }} {{ settings.companyName }}. All rights reserved.</p>
        </div>
      </footer>
    </div>
  `,
})
export class HomeComponent {
  categories = categoriesData as Category[];
  settings = settingsData as Settings;
  year = new Date().getFullYear();

  features = [
    { icon: 'CheckCircle2', title: 'Instant Pricing', desc: 'Get real-time pricing as you configure' },
    { icon: 'Star', title: 'Quality Tiers', desc: 'Economy, Standard, Premium & Luxury' },
    { icon: 'Shield', title: 'No Surprises', desc: 'Transparent itemised quotations' },
    { icon: 'Download', title: 'Save & Export', desc: 'Download PDF or Excel instantly' },
  ];
}
