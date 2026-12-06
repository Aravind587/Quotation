import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent],
  template: `
    <app-navbar />
    <main style="background:#f5f0e8; min-height: 100vh;">
      <router-outlet />
    </main>
  `,
})
export class AppComponent {}
