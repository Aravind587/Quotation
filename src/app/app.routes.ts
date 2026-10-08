import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent) },
  { path: 'categories', loadComponent: () => import('./pages/categories-list/categories-list.component').then(m => m.CategoriesListComponent) },
  { path: 'categories/:categoryId', loadComponent: () => import('./pages/category/category.component').then(m => m.CategoryComponent) },
  { path: 'configure/:productId', loadComponent: () => import('./pages/product-config/product-config.component').then(m => m.ProductConfigComponent) },
  { path: 'cart', loadComponent: () => import('./pages/cart/cart.component').then(m => m.CartComponent) },
  { path: 'quotation', loadComponent: () => import('./pages/quotation/quotation.component').then(m => m.QuotationComponent) },
  { path: 'builder', loadComponent: () => import('./pages/quote-builder/quote-builder.component').then(m => m.QuoteBuilderComponent) },
  { path: '**', redirectTo: '' },
];
