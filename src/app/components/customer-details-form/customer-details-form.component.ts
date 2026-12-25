import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-customer-details-form',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label class="label">
          <app-icon name="User" [size]="12" class="inline mr-1" />
          Full Name *
        </label>
        <input type="text" class="input-field" placeholder="Rajesh Kumar"
               [value]="cart.customer().name"
               (input)="cart.setCustomer({ name: $any($event).target.value })" />
      </div>

      <div>
        <label class="label">
          <app-icon name="Phone" [size]="12" class="inline mr-1" />
          Phone *
        </label>
        <input type="tel" class="input-field" placeholder="+91 98765 43210"
               [value]="cart.customer().phone"
               (input)="cart.setCustomer({ phone: $any($event).target.value })" />
      </div>

      <div>
        <label class="label">
          <app-icon name="Mail" [size]="12" class="inline mr-1" />
          Email
        </label>
        <input type="email" class="input-field" placeholder="rajesh@email.com"
               [value]="cart.customer().email"
               (input)="cart.setCustomer({ email: $any($event).target.value })" />
      </div>

      <div>
        <label class="label">
          <app-icon name="Briefcase" [size]="12" class="inline mr-1" />
          Project Name
        </label>
        <input type="text" class="input-field" placeholder="My Dream Home"
               [value]="cart.customer().projectName"
               (input)="cart.setCustomer({ projectName: $any($event).target.value })" />
      </div>

      <div class="sm:col-span-2">
        <label class="label">
          <app-icon name="MapPin" [size]="12" class="inline mr-1" />
          Address
        </label>
        <textarea class="input-field resize-none" rows="2" placeholder="Flat 4B, Palm Residency, Mumbai"
                  [value]="cart.customer().address"
                  (input)="cart.setCustomer({ address: $any($event).target.value })"></textarea>
      </div>

      <div>
        <label class="label">
          <app-icon name="Building2" [size]="12" class="inline mr-1" />
          City
        </label>
        <input type="text" class="input-field" placeholder="Mumbai"
               [value]="cart.customer().city"
               (input)="cart.setCustomer({ city: $any($event).target.value })" />
      </div>
    </div>
  `,
})
export class CustomerDetailsFormComponent {
  cart = inject(CartService);
}
