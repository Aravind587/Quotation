import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { CartDrawerComponent } from './components/cart-drawer/cart-drawer.component';
import { FloatingCartBarComponent } from './components/floating-cart-bar/floating-cart-bar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, CartDrawerComponent, FloatingCartBarComponent],
  template: `
    <app-navbar (cartOpen)="cartVisible.set(true)" />
    <app-cart-drawer [open]="cartVisible()" (closed)="cartVisible.set(false)" />
    <app-floating-cart-bar />
    <main>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  cartVisible = signal(false);
}
