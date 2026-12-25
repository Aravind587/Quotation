# Implementation Plan — Interior Quotation App Feature Completion

**Project:** Angular 17 standalone, Tailwind CSS, signal-based state, localStorage persistence  
**Build:** `npm run build` (ng build) | **Serve:** `npm start` (ng serve) | **Test:** `npm test` (Karma/Jasmine)  
**All paths relative to `d:\Projects\Quotation\`**

---

## Step 1 — Add `quotationNumber` to the Project interface

**What:** The `Project` interface in `src/app/models/index.ts` does not have a `quotationNumber` field. Add it as an optional string.

**Files:** `src/app/models/index.ts`

**Change:** In the `Project` interface, after `createdAt: string;` add:
```typescript
quotationNumber?: string;
```

**Verify:** `npm run build` — TypeScript must compile with zero errors.

---

## Step 2 — Create `UiStateService`

**What:** Create a new singleton service that carries a signal controlling the client-details slide-over panel. It does not persist to localStorage (panel state is transient).

**Files to create:** `src/app/services/ui-state.service.ts`

**Full file content:**
```typescript
import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UiStateService {
  private _clientPanelOpen = signal(false);
  readonly clientPanelOpen = this._clientPanelOpen.asReadonly();

  openClientPanel(): void  { this._clientPanelOpen.set(true);  }
  closeClientPanel(): void { this._clientPanelOpen.set(false); }
}
```

**Verify:** `npm run build` — compiles clean.

---

## Step 3 — Builder page: wire tier persistence

**What:** In `builder-page.component.ts`, clicking an Economy/Standard/Premium/Luxury tab currently only updates the local `selectedTier` signal — it never persists to the project. After `selectedTier.set(tier)`, also call `projectService.updateProject(this.projectId(), { tier: selectedTier })` so the tier is stored and re-selected when the page reloads.

**Files:** `src/app/pages/builder/builder-page.component.ts`

**Change — add a new method and wire the button:**

Replace the tier-tab button click handler `(click)="selectedTier.set(tier)"` with `(click)="selectTier(tier)"` in the template. Add this method to the class:
```typescript
selectTier(tier: ProjectTier): void {
  this.selectedTier.set(tier);
  this.projectService.updateProject(this.projectId(), { tier });
}
```

Also, in `ngOnInit` after `this.projectId.set(id)`, initialise `selectedTier` from the saved project:
```typescript
const p = this.project();
if (p) {
  this.selectedTier.set(p.tier);  // restore persisted tier
  if (p.rooms.length) {
    this.selectedRoomId.set(p.rooms[0].id);
  }
}
```
(The existing `if (p?.rooms.length)` block already sets `selectedRoomId`; merge the tier restore into the same block.)

**Verify:** `npm run build` — compiles clean.

---

## Step 4 — Builder page: replace hardcoded GST 18% with `settingsService`

**What:** The right panel currently shows `GST (18%)` hardcoded and computes `totalAmount() * 0.18`. Replace both with `settingsService.settings().gstPercent`.

**Files:** `src/app/pages/builder/builder-page.component.ts`

**Changes in the template** (three spots in the right panel):
1. `<span>GST (18%)</span>` → `<span>GST ({{ settingsService.settings().gstPercent }}%)</span>`
2. `{{ formatCurrency(totalAmount() * 0.18) }}` → `{{ formatCurrency(totalAmount() * settingsService.settings().gstPercent / 100) }}`
3. `{{ formatCurrency(totalAmount() * 1.18) }}` → `{{ formatCurrency(totalAmount() * (1 + settingsService.settings().gstPercent / 100)) }}`

Note: `settingsService` is already injected as `private settingsService = inject(SettingsService)`. Change it from `private` to `readonly` (or expose a getter) so the template can access it, or rename the injection to a public property: `settingsService = inject(SettingsService)` (remove `private`).

**Verify:** `npm run build` — compiles clean. Visual check: builder right panel shows `GST (18%)` (from default settings).

---

## Step 5 — Builder page: add Client Details slide-over panel + wire button

**What:** Add a right-side drawer overlay (z-50) with a form for Client Name, Phone, Email, Address fields. Wire the existing `Client Details` button at the bottom to open it. On save, call `projectService.updateProject`. After saving, show client name (or "No client added") below Grand Total.

**Files:** `src/app/pages/builder/builder-page.component.ts`

### Class changes

1. Import `UiStateService`:
   ```typescript
   import { UiStateService } from '../../services/ui-state.service';
   ```

2. Add injections and state fields:
   ```typescript
   uiState = inject(UiStateService);

   // Client form fields (transient, not persisted until Save)
   clientName  = '';
   clientPhone = '';
   clientEmail = '';
   clientAddress = '';

   openClientPanel(): void {
     // Pre-fill from existing client data
     const c = this.project()?.client;
     this.clientName    = c?.name    ?? '';
     this.clientPhone   = c?.phone   ?? '';
     this.clientEmail   = c?.email   ?? '';
     this.clientAddress = c?.address ?? '';
     this.uiState.openClientPanel();
   }

   saveClient(): void {
     if (!this.clientName.trim()) return;
     this.projectService.updateProject(this.projectId(), {
       client: {
         name:    this.clientName.trim(),
         phone:   this.clientPhone.trim(),
         email:   this.clientEmail.trim(),
         address: this.clientAddress.trim(),
       }
     });
     this.uiState.closeClientPanel();
   }
   ```

### Template changes

1. **Wire the existing button** — change:
   ```html
   <button class="w-full text-center text-xs text-stone-400 underline hover:text-stone-300 transition-colors">
     Client Details
   </button>
   ```
   to:
   ```html
   <button
     class="w-full text-center text-xs text-stone-400 underline hover:text-stone-300 transition-colors"
     (click)="openClientPanel()">
     Client Details
   </button>
   ```

2. **Show client summary below Grand Total** — insert after the `grand total` row div and before the closing `</div>` of the `space-y-2` block:
   ```html
   <div class="mt-3 pt-3 border-t border-stone-700">
     @if (project()?.client?.name) {
       <p class="text-xs text-stone-300">
         Client: <span class="text-white font-medium">{{ project()!.client!.name }}</span>
       </p>
     } @else {
       <p class="text-xs text-stone-500 italic">No client added</p>
     }
   </div>
   ```

3. **Add the slide-over panel** — append this block inside the root `<div class="flex overflow-hidden">` (as a sibling after the three `<aside>`/`<main>` panels, not nested inside them):
   ```html
   <!-- Client Details Slide-over -->
   @if (uiState.clientPanelOpen()) {
     <!-- Backdrop -->
     <div class="fixed inset-0 bg-black/40 z-40" (click)="uiState.closeClientPanel()"></div>

     <!-- Drawer -->
     <div class="fixed right-0 top-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col">
       <div class="flex items-center justify-between px-5 py-4 border-b border-stone-200">
         <h3 class="font-semibold text-stone-800">Client Details</h3>
         <button (click)="uiState.closeClientPanel()"
                 class="text-stone-400 hover:text-stone-700 transition-colors">
           <app-icon name="X" [size]="18" />
         </button>
       </div>

       <div class="flex-1 overflow-y-auto p-5 space-y-4">
         <div>
           <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">
             Client Name <span class="text-red-500">*</span>
           </label>
           <input type="text" [(ngModel)]="clientName"
                  class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  placeholder="e.g. Rahul Sharma" />
         </div>
         <div>
           <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Phone</label>
           <input type="tel" [(ngModel)]="clientPhone"
                  class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  placeholder="+91 98765 43210" />
         </div>
         <div>
           <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Email</label>
           <input type="email" [(ngModel)]="clientEmail"
                  class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  placeholder="client@example.com" />
         </div>
         <div>
           <label class="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1">Address</label>
           <textarea [(ngModel)]="clientAddress" rows="3"
                     class="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 resize-none"
                     placeholder="Flat / Street / City"></textarea>
         </div>
       </div>

       <div class="p-5 border-t border-stone-200 flex gap-3">
         <button (click)="uiState.closeClientPanel()"
                 class="flex-1 py-2 rounded-lg border border-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-50">
           Cancel
         </button>
         <button (click)="saveClient()"
                 [disabled]="!clientName.trim()"
                 class="flex-1 py-2 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-40"
                 style="background:#5c4a1e">
           Save
         </button>
       </div>
     </div>
   }
   ```

**Verify:** `npm run build` — compiles clean.

---

## Step 6 — Navbar: Add Client button on builder route

**What:** On the builder route, insert an "Add Client" button between the existing Save and Preview buttons in the navbar's right-side context block. The button uses the `User` icon (already in `IconComponent`). It calls `uiState.openClientPanel()`. Show a small green dot indicator on the button when the current project has a `client.name`.

**Files:** `src/app/components/navbar/navbar.component.ts`

### Class changes

1. Import `UiStateService`:
   ```typescript
   import { UiStateService } from '../../services/ui-state.service';
   ```

2. Add injections:
   ```typescript
   uiState = inject(UiStateService);

   currentProject = computed(() => {
     const id = this.currentProjectId();
     return id ? this.projectService.getProject(id) : undefined;
   });
   ```
   `computed` must be imported from `@angular/core` (already imported). Add to the existing `import { Component, inject, signal, Output, EventEmitter } from '@angular/core'` → add `computed`.

### Template change — replace the `@if (isBuilder())` block:

```html
@if (isBuilder()) {
  <div class="flex items-center gap-2 shrink-0">
    <button class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium"
            (click)="saveProject()">
      Save
    </button>

    <!-- Add Client button -->
    <button
      class="relative px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium flex items-center gap-1.5"
      (click)="uiState.openClientPanel()"
      title="Add Client">
      <app-icon name="User" [size]="14" />
      <span>Client</span>
      @if (currentProject()?.client?.name) {
        <span class="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-green-500"></span>
      }
    </button>

    <a [routerLink]="['/preview', currentProjectId()]"
       class="px-3 py-1.5 text-sm rounded-lg text-white font-medium transition-colors btn-primary"
       style="background:#5c4a1e">
      Preview
    </a>
  </div>
}
```

**Verify:** `npm run build` — compiles clean.

---

## Step 7 — Navbar: Preview route — move status pills + share buttons to navbar

**What:** On the preview route, replace the current single "← Back to Builder" + "Print / PDF" navbar block with: Back link | status pills (Draft / Sent / Approved) | divider | WhatsApp | Email | Print/PDF. The preview page's own action bar will be simplified to keep only the Back link (or removed entirely). Status pill click calls `projectService.updateProject`. WhatsApp and Email open window URLs.

**Files:** `src/app/components/navbar/navbar.component.ts`

### Class changes — add methods:

```typescript
// Must inject ProjectService (already injected as private projectService)
// Expose it publicly for template use, or add explicit methods.

setProjectStatus(status: 'Draft' | 'Sent' | 'Approved'): void {
  const id = this.currentProjectId();
  if (id) this.projectService.updateProject(id, { status });
}

shareWhatsApp(): void {
  const p = this.currentProject();
  if (!p) return;
  const text = `Quotation for ${p.name} (${p.tier} tier) - Ref: ${p.quotationNumber ?? 'Draft'}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}

shareEmail(): void {
  const p = this.currentProject();
  if (!p) return;
  const subject = `Quotation for ${p.name}`;
  const body    = `Dear Client,\n\nPlease find your interior quotation for "${p.name}" (${p.tier} tier).\n\nRef: ${p.quotationNumber ?? 'Draft'}\n\nRegards,\nInteriorCraft Studio`;
  window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
}
```

Add `statuses: Array<'Draft' | 'Sent' | 'Approved'> = ['Draft', 'Sent', 'Approved'];` as a class field.

### Template change — replace the `@else if (isPreview())` block:

```html
@else if (isPreview()) {
  <div class="flex items-center gap-2 shrink-0 flex-wrap">
    <a [routerLink]="['/builder', currentProjectId()]"
       class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium">
      ← Builder
    </a>

    <div class="w-px h-5 bg-stone-300 hidden sm:block"></div>

    <!-- Status pills -->
    @for (s of statuses; track s) {
      <button
        [class]="'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ' +
          (currentProject()?.status === s
            ? 'bg-stone-900 text-white border-transparent'
            : 'border-stone-300 text-stone-600 hover:bg-stone-100')"
        (click)="setProjectStatus(s)">
        {{ s }}
      </button>
    }

    <div class="w-px h-5 bg-stone-300 hidden sm:block"></div>

    <!-- WhatsApp -->
    <button
      class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors"
      (click)="shareWhatsApp()">
      WhatsApp
    </button>

    <!-- Email -->
    <button
      class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors"
      (click)="shareEmail()">
      Email
    </button>

    <!-- Print / PDF -->
    <button
      class="px-3 py-1.5 text-xs font-medium rounded-lg text-white transition-colors btn-primary"
      style="background:#5c4a1e"
      (click)="printPDF()">
      Print / PDF
    </button>
  </div>
}
```

**Verify:** `npm run build` — compiles clean.

---

## Step 8 — Preview page: simplify action bar + wire WhatsApp/Email + quotation number + badge polish

This step covers items 6, 7, and the Preview portion of item 8 from the task spec.

**Files:** `src/app/pages/preview/preview-page.component.ts`

### 8a — Quotation number generation

Add a class property and generate in `ngOnInit`:

```typescript
// In class fields:
quotationNumber = signal<string>('');

// In ngOnInit, after this.projectId.set(id):
const p = this.project();
if (p) {
  if (p.quotationNumber) {
    this.quotationNumber.set(p.quotationNumber);
  } else {
    const today = new Date();
    const yyyymmdd = today.getFullYear().toString()
      + String(today.getMonth() + 1).padStart(2, '0')
      + String(today.getDate()).padStart(2, '0');
    const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const num = `IQ-${yyyymmdd}-${rand}`;
    this.quotationNumber.set(num);
    this.projectService.updateProject(id, { quotationNumber: num });
  }
}
```

### 8b — Confirm no hardcoded 0.18 in preview page

The preview page already reads `settings().gstPercent` throughout (CGST/SGST split computation). The template shows `settings().gstPercent / 2` and computes `subtotal() * (1 + settings().gstPercent / 100)`. **Confirm** — search for `0.18` in the file; none present. No change needed.

### 8c — WhatsApp and Email buttons in the preview page action bar

Currently both buttons are inert (`<button>` with no `(click)`). Wire them (keep them here as a fallback for smaller-screen layouts where the navbar buttons may wrap off-screen):

```typescript
shareWhatsApp(): void {
  const p = this.project();
  const s = this.settingsService.settings();
  const grandTotal = this.subtotal() * (1 + s.gstPercent / 100);
  const text = `Quotation from ${s.companyName} for "${p?.name ?? ''}" - Total: ₹${Math.round(grandTotal).toLocaleString('en-IN')} - Ref: ${this.quotationNumber()}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}

shareEmail(): void {
  const p = this.project();
  const s = this.settingsService.settings();
  const grandTotal = this.subtotal() * (1 + s.gstPercent / 100);
  const subject = `Quotation from ${s.companyName} for ${p?.name ?? ''}`;
  const body    = `Dear Client,\n\nPlease find the interior design quotation for "${p?.name ?? ''}".\n\nTier: ${p?.tier ?? ''}\nRef: ${this.quotationNumber()}\nTotal: ₹${Math.round(grandTotal).toLocaleString('en-IN')}\n\nRegards,\n${s.companyName}`;
  window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
}
```

Wire in template: `(click)="shareWhatsApp()"` and `(click)="shareEmail()"` on the respective buttons.

### 8d — Remove fallback New Project button from preview navbar / simplify preview action bar

The preview page action bar currently also contains status pills, WhatsApp, Email, PDF buttons (now moved to navbar in step 7). Simplify the action bar to **only** the Back link (keep status pills and share buttons visible in the action bar too on mobile — this is fine as they are already there; just ensure the `downloadPDF()` button's `(click)` still calls `downloadPDF()` and that `printPDF()` also calls `window.print()`). No removal needed here — the action bar in preview-page already has the correct structure. Just ensure the WhatsApp and Email buttons are wired (done in 8c above). No change needed to the navbar's fallback `@else` block (which already only shows `New Project`).

### 8e — Quotation badge styling

In the preview-page template, update the quotation badge block to show the quotation number:

Replace:
```html
<div class="border-2 border-stone-800 rounded-lg px-4 py-2 inline-block mb-2">
  <p class="text-xs font-bold uppercase tracking-widest text-stone-800">
    {{ project()?.status === 'Approved' ? 'INVOICE' : 'QUOTATION' }}
  </p>
  @if (project()?.status === 'Draft') {
    <p class="text-xs text-stone-500">DRAFT</p>
  }
</div>
<p class="text-xs text-stone-500">Date: {{ today() }}</p>
```

With:
```html
<div class="border-2 border-stone-800 rounded-lg px-4 py-2 inline-block mb-1">
  <p class="text-xs font-bold uppercase tracking-widest text-stone-800">
    {{ project()?.status === 'Approved' ? 'INVOICE' : 'QUOTATION' }}
  </p>
  <p class="text-xs text-stone-500 uppercase tracking-wide">
    {{ project()?.status ?? 'Draft' }}
  </p>
</div>
<p class="text-xs font-semibold text-stone-700 mb-1">{{ quotationNumber() }}</p>
<p class="text-xs text-stone-500">Date: {{ today() }}</p>
```

**Verify:** `npm run build` — compiles clean.

---

## Step 9 — Projects page: inject PricingService and show project totals

**What:** In `projects-page.component.ts`, inject `PricingService` and import `productsData`/`qualityTiersData`. Add a `projectTotal(project)` method that sums all `room.selectedItems` using `pricingService.calcLineItem`. Replace the `—` in the stats row with `formatCurrency(projectTotal(project))`.

**Files:** `src/app/pages/projects/projects-page.component.ts`

### Class changes

1. Add imports at the top:
   ```typescript
   import { PricingService } from '../../services/pricing.service';
   import { Product, QualityTier } from '../../models';
   import productsData from '../../data/products.json';
   import qualityTiersData from '../../data/qualityTiers.json';
   ```

2. Add injections and data:
   ```typescript
   private pricingService = inject(PricingService);
   private readonly allProducts = productsData as Product[];
   private readonly allQualityTiers = qualityTiersData as QualityTier[];
   ```

3. Add methods:
   ```typescript
   projectTotal(project: Project): number {
     let total = 0;
     for (const room of project.rooms) {
       for (const item of room.selectedItems) {
         const product = this.allProducts.find(p => p.id === item.productId);
         const qt = this.allQualityTiers.find(
           qt => qt.productId === item.productId && qt.tierName === item.tier
         );
         if (!product || !qt) continue;
         const result = this.pricingService.calcLineItem(
           product, qt, item.dimensions, item.quantity, []
         );
         total += result.lineTotal;
       }
     }
     return total;
   }

   formatCurrency(amount: number): string {
     return this.pricingService.formatCurrency(amount);
   }
   ```

### Template change

In the stats row, replace:
```html
<span>—</span>
```
with:
```html
<span>{{ formatCurrency(projectTotal(project)) }}</span>
```

**Verify:** `npm run build` — compiles clean. Project cards should show `₹0` for projects without items and a real total for projects with items.

---

## Step 10 — Projects page: Empty state when no projects

**What:** When `projectService.projects()` is empty, show a centered empty-state message with a CTA button, placed *before* the dashed New Project card in the grid.

**Files:** `src/app/pages/projects/projects-page.component.ts`

### Template change

Inside the grid `<div class="grid ...">`, insert this block *before* the `@for` loop (or add it just after the opening grid div, before the existing project cards):
```html
@if (projectService.projects().length === 0) {
  <div class="col-span-full flex flex-col items-center justify-center py-16 text-center">
    <div class="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
         style="background:#f5f0e8">
      <app-icon name="Briefcase" [size]="32" class="text-stone-400" style="color:#5c4a1e" />
    </div>
    <p class="text-stone-700 font-semibold text-lg mb-1">No projects yet</p>
    <p class="text-stone-400 text-sm mb-5">Create your first interior quotation project to get started.</p>
    <button
      class="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-colors"
      style="background:#5c4a1e"
      (click)="showModal.set(true)">
      <app-icon name="Plus" [size]="14" />
      New Project
    </button>
  </div>
}
```

**Verify:** `npm run build` — clean. When no projects exist, the empty state shows before the dashed card.

---

## Step 11 — Verify `preview-page` has no hardcoded 0.18

**What:** Confirm `preview-page.component.ts` has no `0.18` literal. The file already uses `settings().gstPercent / 100` exclusively. This is a read/confirm step, no code change expected.

**Action:** `grep -n "0\.18" src/app/pages/preview/preview-page.component.ts` — should return nothing. If any is found, replace with `settings().gstPercent / 100`.

**Verify:** `npm run build` — clean.

---

## Step 12 — Verify active-room left-border accent and rename autofocus

**What:** Confirm the builder sidebar already applies `border-l-2` + `style="border-left-color:#5c4a1e"` to the active room button, and that the rename input has `autofocus`. Both are already present in the current code (confirmed in reading).

**Action:** No code change. Visual verification: open a project in the builder and confirm the selected room shows the olive left accent.

**Files:** None (read-only verification step)

**Verify:** `npm run build` — clean.

---

## Step 13 — Full build verification

**What:** Run a clean production build to confirm all changes compile together without errors.

**Command:** `npm run build`

**Expected:** Exit code 0, no TypeScript errors, no template binding errors in the Angular compiler output.

---

## Summary of files created vs modified

| File | Action |
|------|--------|
| `src/app/services/ui-state.service.ts` | **CREATE** |
| `src/app/models/index.ts` | **MODIFY** — add `quotationNumber?: string` to `Project` |
| `src/app/pages/builder/builder-page.component.ts` | **MODIFY** — tier persistence, GST from settings, client panel wiring, slide-over panel |
| `src/app/components/navbar/navbar.component.ts` | **MODIFY** — Add Client button, preview route with status pills + share actions |
| `src/app/pages/preview/preview-page.component.ts` | **MODIFY** — quotation number generation, badge polish, wire WhatsApp/Email |
| `src/app/pages/projects/projects-page.component.ts` | **MODIFY** — pricing injection, project total, empty state |

---

## Key TypeScript patterns to follow

- All signals use `signal<T>()` + `asReadonly()` pattern (see `UiStateService` in step 2)
- Templates use `@if` / `@for` (Angular 17 control flow syntax — NOT `*ngIf`/`*ngFor`)  
- Services are `@Injectable({ providedIn: 'root' })`, injected with `inject()`
- `computed()` is used for derived state (no manual subscriptions)
- No `ngOnChanges` / `ngOnDestroy` — the components use `OnInit` for param reading
- `FormsModule` is already imported in `BuilderPageComponent` — `[(ngModel)]` works in builder template
- The `IconComponent` already has `User`, `X`, `Plus`, `Briefcase`, `Mail`, `MessageCircle` icons — use these names exactly
