import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UiStateService {
  private _clientPanelOpen = signal(false);
  readonly clientPanelOpen = this._clientPanelOpen.asReadonly();

  openClientPanel(): void  { this._clientPanelOpen.set(true);  }
  closeClientPanel(): void { this._clientPanelOpen.set(false); }
}
