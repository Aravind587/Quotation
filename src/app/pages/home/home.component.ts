import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CategoryCardComponent } from '../../components/category-card/category-card.component';
import { IconComponent } from '../../shared/icon.component';
import categoriesData from '../../data/categories.json';
import settingsData from '../../data/settings.json';
import { Category } from '../../models';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, CommonModule, CategoryCardComponent, IconComponent],
  template: `
    <div class="min-h-screen">

      <!-- Hero -->
      <section class="relative bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 text-white overflow-hidden">
        <!-- Decorative blobs -->
        <div class="absolute top-0 right-0 w-96 h-96 bg-brand-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
        <div class="absolute bottom-0 left-0 w-72 h-72 bg-brand-400/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/3 pointer-events-none"></div>

        <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28">
          <div class="max-w-2xl">
            <span class="inline-block badge bg-brand-500/20 text-brand-300 border border-brand-500/30 mb-5 text-xs px-3 py-1.5">
              ✦ Instant Interior Quotation Tool
            </span>
            <h1 class="font-display text-4xl sm:text-5xl md:text-6xl font-bold leading-tight mb-6">
              Design Your Dream Home,
              <span class="gradient-text"> Know the Price</span>
              Instantly
            </h1>
            <p class="text-stone-300 text-lg md:text-xl leading-relaxed mb-8">
              Build a detailed interior quotation for kitchens, wardrobes, living rooms and more.
              Choose quality tiers, customise dimensions, and get a print-ready quote — all in your browser.
            </p>
            <div class="flex flex-wrap gap-3">
              <a routerLink="/categories" class="btn-primary text-base px-6 py-3">
                Get a Free Quote
                <app-icon name="ArrowRight" [size]="18" />
              </a>
              <a routerLink="/cart"
                 class="btn-secondary text-base px-6 py-3 border-stone-600 text-stone-300 hover:bg-stone-700 hover:text-white">
                View My Cart
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- Features -->
      <section class="bg-white border-b border-stone-100 py-12">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-6">
            @for (feat of features; track feat.title) {
              <div class="text-center">
                <div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-50 mb-3">
                  <app-icon [name]="feat.icon" [size]="22" class="text-brand-500" />
                </div>
                <h3 class="font-semibold text-stone-800 text-sm">{{ feat.title }}</h3>
                <p class="text-stone-500 text-xs mt-1 leading-relaxed">{{ feat.desc }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Categories -->
      <section class="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="text-center mb-10">
          <h2 class="section-title mb-3">What Are You Designing?</h2>
          <p class="text-stone-500 text-lg max-w-xl mx-auto">
            Select a space to explore products and build your custom quotation.
          </p>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
          @for (cat of categories; track cat.id) {
            <app-category-card [category]="cat" />
          }
        </div>
      </section>

      <!-- CTA Banner -->
      <section class="bg-brand-500 py-14">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 text-center text-white">
          <h2 class="font-display text-3xl md:text-4xl font-bold mb-4">
            Ready to Start Planning?
          </h2>
          <p class="text-brand-100 text-lg mb-8">
            Build a complete room-by-room quotation in minutes. Download it as a PDF or share it directly.
          </p>
          <a routerLink="/categories"
             class="inline-flex items-center gap-2 bg-white text-brand-600 font-bold px-8 py-4 rounded-2xl hover:bg-brand-50 transition-colors shadow-lg text-base">
            Start Building Your Quote
            <app-icon name="ArrowRight" [size]="18" />
          </a>
        </div>
      </section>

    </div>
  `,
})
export class HomeComponent {
  categories = categoriesData as Category[];

  features = [
    { icon: 'CheckCircle2', title: 'Instant Pricing',  desc: 'Get accurate price estimates in seconds — no waiting for a sales call.' },
    { icon: 'Star',         title: 'Quality Tiers',    desc: 'Compare Economy, Standard, Premium & Luxury options side by side.' },
    { icon: 'Shield',       title: 'No Surprises',     desc: 'All costs clearly itemised — materials, labour, add-ons, and GST.' },
    { icon: 'Clock',        title: 'Save & Download',  desc: 'Build your quote at your own pace and download it as a PDF.' },
  ];
}
