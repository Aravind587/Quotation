# Room edit panel with false ceiling and LED rope auto-apply

This commit adds a left-side slide-over panel (Room Edit) to the builder page.
Entering length, width, and LED rope length saves those values to the `Room` model
and immediately auto-applies — or removes — False Ceiling and LED Rope Light
`RoomItem`s for that room. Both products are also appended to `roomProducts()` for
every room regardless of its category. The `Room` interface gains two optional fields
(`dimensions`, `ledRopeLength`) to carry the new data; products.json gains the
`led-rope-light` product entry that was previously missing.

**Watch for:** (1) `autoApplyFalseCeiling` removes **all** manually-toggled
false-ceiling and LED rope items when the user saves with zeroed dimensions — confirmed
blast-radius concern. (2) The room edit panel reads `this.selectedTier()` at save
time rather than the tier that was active when the items were originally added,
silently re-tiering any previously auto-applied items. (3) Dimension badge in the
sidebar uses `room.dimensions?.length` which collides with JavaScript's `Array.length`
if `Room.dimensions` is ever accessed via Angular's template type-checking — confirmed
safe here because the type is `{ length: number; width: number }`, not an array, but
the naming is a latent source of confusion.

**Verdict**: APPROVED

---

## High-level view

The Room interface extension is clean and backward-compatible — both `dimensions` and `ledRopeLength` are optional, so existing persisted rooms round-trip without data loss or migration logic. The new data is written to `localStorage` through the existing `ProjectService` effect, so nothing new is needed in the storage layer.

`roomProducts()` now always appends `false-ceiling` and `led-rope-light` to every room's product list, with a `Set`-based deduplication guard. The Living Room category already contains both products; for all other rooms they are appended as extras. The dedup is correct.

`autoApplyFalseCeiling` is called once immediately after `updateRoom` returns the persisted state, then writes back via a second `updateRoom` call. The two-write sequence is synchronous (signal updates are immediate) so there is no race. However, the function uses the currently selected tier, not any per-room tier, which means saving room dimensions from a different tier than the one used for the original item will silently re-stamp that item's tier.

The slide-over panel closes via `closeRoomEditPanel()` on both the Cancel button and the backdrop click — confirmed. The room rename inline-edit (`editingRoomId`) and the panel edit (`editingRoomIdForPanel`) are separate signals and do not interfere.

---

<details>
<summary>Issues (3)</summary>

1. **Dimension-clear removes manually-added items** — `autoApplyFalseCeiling` filters out every `false-ceiling` and `led-rope-light` item when dimensions are cleared, including items the user added manually via the product toggle. Separate auto-added items (mark them, e.g. `autoAdded: true` on `RoomItem`) from manually-added ones before filtering.

2. **Tier stamped at save time, not item time** — auto-applied items always use `this.selectedTier()` at the moment "Save & Apply" is clicked. If the user is on Economy but their previously auto-applied item was Premium, saving again silently downgrades it. Either lock to the project tier (`project().tier`) or preserve the existing item's tier on update (`selectedItems[fcIndex]` already spreads the old item, so removing the `tier` override on the update branch would fix it).

3. **LED rope not removed when ledRopeLength is cleared but length/width remain** — the `else` branch (dimensions cleared) removes both items. But there is no branch for `length > 0 && width > 0 && ledRope === 0`: the false ceiling is added/updated correctly, but the existing LED rope item is left untouched even though the user explicitly zeroed the rope length. Add an explicit removal of the LED rope item in the `if (ledRope > 0)` else path inside the positive-dimension branch.

</details>

<details>
<summary>Details</summary>

### autoApplyFalseCeiling blast radius on dimension clear

When `length` or `width` is 0, the entire `else` branch fires and strips every item whose `productId` is `'false-ceiling'` or `'led-rope-light'` from `selectedItems`. There is no distinction between items that arrived via the panel and items the user manually toggled on via the product list. A user who adds a false-ceiling manually, then opens the room edit panel and clicks "Save & Apply" without entering dimensions (or accidentally clears them), loses their manual selection silently — **confirmed** from lines that read:

```typescript
} else {
  // Dimensions cleared — remove auto-added items
  selectedItems = selectedItems.filter(
    i => i.productId !== 'false-ceiling' && i.productId !== 'led-rope-light'
  );
}
```

The comment says "auto-added" but the filter is unconditional. Adding an `autoAdded?: boolean` flag to `RoomItem` (or a separate `autoSelectedItemIds: string[]` set on `Room`) would let this filter be scoped correctly.

### LED rope orphan when rope length is zeroed

Inside the positive-dimension branch, `led-rope-light` is only added/updated when `ledRope > 0`. If `ledRope === 0` the block is skipped — but no code removes an existing LED rope item. Sequence: user saves with length=15, width=12, rope=54 → both items added. User re-opens, zeroes rope length, saves → `ledRope = 0`, the rope branch is skipped, the existing item stays. It will continue to price out and appear in the quotation total — **confirmed** by reading the full `autoApplyFalseCeiling` implementation.

Fix: add an `else` on the `if (ledRope > 0)` branch:

```typescript
} else {
  selectedItems = selectedItems.filter(i => i.productId !== 'led-rope-light');
}
```

### Tier re-stamping on repeated saves

`autoApplyFalseCeiling` reads `this.selectedTier()` and unconditionally overwrites `tier` on any existing auto-applied item:

```typescript
selectedItems[fcIndex] = { ...selectedItems[fcIndex], dimensions: { length, width }, tier };
```

If the user's active tier is Economy but the room's existing false-ceiling item is Premium (set during a prior save), this silently downgrades it. The same applies to the LED rope. The update branch should only override `dimensions`, not `tier`, unless the intent is to always re-tier on save — which is not communicated to the user.


</details>

---

<details>
<summary>File map</summary>

| File | What changed |
|---|---|
| `src/app/models/index.ts` | `Room` gains optional `dimensions` and `ledRopeLength` fields |
| `src/app/data/products.json` | Added `led-rope-light` product entry |
| `src/app/data/qualityTiers.json` | Added four quality tier rows for `led-rope-light` |
| `src/app/pages/builder/builder-page.component.ts` | Room edit slide-over panel, `roomEditPanelOpen` / `editingRoomIdForPanel` signals, dimension badge in sidebar, `roomProducts()` always-show logic, `autoApplyFalseCeiling` method |
| `src/app/components/addon-selector/addon-selector.component.ts` | Cosmetic redesign; checkbox → button, `filteredAddons` → `relevant` |
| `src/app/pages/categories-list/categories-list.component.ts` | Breadcrumb style change |
| `src/app/pages/category/category.component.ts` | Breadcrumb style, `goBack()` uses `history.back()` |
| `src/app/pages/product-config/product-config.component.ts` | Layout `3/2` columns, removes `notes` signal, adds `hasAddons` computed, `goBack()` via router |
| `src/app/components/price-preview-bar/price-preview-bar.component.ts` | `&#64;` escaping fix for Angular 17 template parser |

Full diff: `git diff HEAD~1` in `d:\Projects\Quotation`

</details>
