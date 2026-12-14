import { Component, OnDestroy, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { installGlobalNumberInputBehavior } from './shared/global-number-inputs';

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
export class AppComponent implements OnInit, OnDestroy {
  private platformId = inject(PLATFORM_ID);
  private teardownNumberInputs?: () => void;

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.teardownNumberInputs = installGlobalNumberInputBehavior();
    }
  }

  ngOnDestroy(): void {
    this.teardownNumberInputs?.();
  }
}
