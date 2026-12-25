/**
 * Installs global behavior for all editable `<input type="number">` elements:
 * 1. Clicking/focusing an input with initial value `0` clears the `0` so the
 *    user's typed digit isn't prefixed (e.g. `1` instead of `01`). Existing
 *    non-zero values (e.g. `2`, `110`) remain intact for editing.
 * 2. Prevents leading zeros before digits during input (`01` -> `1`, while
 *    preserving decimal values like `0.5`).
 * 3. Prevents reactive recalculation (`null -> 0`) from writing `'0'` back
 *    into the currently focused input while cleared or typing a decimal.
 * 4. Restores `'0'` on blur if a zero-backed input was left empty.
 */
export function installGlobalNumberInputBehavior(): () => void {
  const nativeValueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  if (!nativeValueDesc?.get || !nativeValueDesc?.set) {
    return () => {};
  }

  const nativeGet = (el: HTMLInputElement): string => nativeValueDesc.get!.call(el);
  const nativeSet = (el: HTMLInputElement, val: string): void => {
    nativeValueDesc.set!.call(el, val);
  };

  interface FocusedNumberState {
    allowEmpty: boolean;
    restoreZeroOnBlur: boolean;
  }

  const states = new WeakMap<HTMLInputElement, FocusedNumberState>();
  let activeEl: HTMLInputElement | null = null;
  let internalWrite = false;

  const isEditableNumberInput = (target: EventTarget | null): target is HTMLInputElement => {
    return (
      target instanceof HTMLInputElement &&
      target.type === 'number' &&
      !target.readOnly &&
      !target.disabled
    );
  };

  const isZeroText = (raw: string): boolean => /^-?0+(\.0+)?$/.test(raw.trim());

  const stripLeadingZeros = (raw: string): string => raw.replace(/^(-?)0+(?=\d)/, '$1');

  const cleanupInput = (el: HTMLInputElement, normalizeOnBlur: boolean): void => {
    const state = states.get(el);
    if (!state) return;

    states.delete(el);
    if (activeEl === el) {
      activeEl = null;
    }

    try {
      delete (el as unknown as { value?: string }).value;
    } catch {
      // Ignore if host environment refuses property deletion
    }

    if (!normalizeOnBlur) return;

    const current = nativeGet(el).trim();
    if (current === '') {
      if (state.restoreZeroOnBlur) {
        nativeSet(el, '0');
      }
    } else {
      const normalized = stripLeadingZeros(current);
      if (normalized !== current) {
        nativeSet(el, normalized);
      }
    }
  };

  const installValueGuard = (el: HTMLInputElement, state: FocusedNumberState): void => {
    try {
      Object.defineProperty(el, 'value', {
        configurable: true,
        enumerable: true,
        get(): string {
          return nativeGet(el);
        },
        set(next: unknown): void {
          if (internalWrite) {
            nativeSet(el, next == null ? '' : String(next));
            return;
          }
          const nextStr = next == null ? '' : String(next);
          if (state.allowEmpty && nextStr !== '' && isZeroText(nextStr)) {
            // Keep the input empty while focused so reactive `|| 0` recalculation
            // does not inject `0` before the user finishes typing (e.g. `05` or losing `0.`).
            state.restoreZeroOnBlur = true;
            return;
          }
          state.allowEmpty = nextStr === '';
          state.restoreZeroOnBlur = isZeroText(nextStr);
          nativeSet(el, nextStr);
        },
      });
    } catch {
      // Fallback safely without per-element guard if non-configurable
    }
  };

  const onFocusIn = (e: FocusEvent): void => {
    if (activeEl && activeEl !== e.target) {
      cleanupInput(activeEl, true);
    }

    if (!isEditableNumberInput(e.target)) return;
    const el = e.target;
    const raw = nativeGet(el).trim();
    const zeroOnFocus = raw !== '' && isZeroText(raw);

    const state: FocusedNumberState = {
      allowEmpty: zeroOnFocus || raw === '',
      restoreZeroOnBlur: zeroOnFocus,
    };

    states.set(el, state);
    activeEl = el;
    installValueGuard(el, state);

    if (zeroOnFocus) {
      internalWrite = true;
      try {
        nativeSet(el, '');
      } finally {
        internalWrite = false;
      }
    }
  };

  const onInput = (e: Event): void => {
    if (!isEditableNumberInput(e.target)) return;
    const el = e.target;
    const state = states.get(el);
    const raw = nativeGet(el);

    if (raw === '') {
      if (state) {
        state.allowEmpty = true;
      }
      return;
    }

    if (state) {
      state.allowEmpty = false;
      state.restoreZeroOnBlur = isZeroText(raw);
    }

    const normalized = stripLeadingZeros(raw);
    if (normalized !== raw) {
      internalWrite = true;
      try {
        nativeSet(el, normalized);
      } finally {
        internalWrite = false;
      }
    }
  };

  const onFocusOut = (e: FocusEvent): void => {
    if (!isEditableNumberInput(e.target)) return;
    cleanupInput(e.target, true);
  };

  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('input', onInput, true);
  document.addEventListener('focusout', onFocusOut, true);

  return () => {
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('input', onInput, true);
    document.removeEventListener('focusout', onFocusOut, true);
    if (activeEl) {
      cleanupInput(activeEl, false);
    }
  };
}

