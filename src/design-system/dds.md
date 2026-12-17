# Discuss Design System (DDS)

The tokens, base styles, and components behind the Discuss dashboard and widget. DDS was forked from ken-design-system 2.0.0 (commit 1da4fcd) and now lives only in this repository.

Before writing any UI code, read `components.md` for the full class reference.

## Tailwind 4 architecture

**Tailwind target:** Tailwind CSS 4.

- `dds.css` is the stylesheet. It starts with `@import "tailwindcss";`
- All design tokens live in `@theme {}` in `dds.css`
- `admin.css` imports it for the dashboard, and `client.css` imports it into a `dds` layer for the widget

**Maintenance rules:**
- Do not use `@tailwind base/components/utilities`. Tailwind 4 uses `@import "tailwindcss"`.
- Do not use `theme(...)` calls in custom CSS. Use `var(--color-*)` or semantic variables.
- Do not put tokens in `tailwind.config.js`. Use CSS `@theme`.
- Browser support: Safari 16.4+, Chrome 111+, Firefox 128+.

## Standards basis

| Domain | Authority |
|---|---|
| Accessibility | WCAG 2.2 (AA). Non-negotiable. |
| Contrast | APCA (WCAG 3.0 draft), as a secondary check. |
| HTML semantics | WHATWG HTML Living Standard |
| CSS | W3C CSS Working Group |
| Typography | Bringhurst, Lupton, Material (cherry-picked curve) |
| Touch targets | Apple HIG (44px), WCAG 2.5.8 (24px minimum) |

## Shadows and borders

**The rule:** shadows for surfaces, borders for form controls. Never both on the same element.

- Presentational cards/panels → shadow only is WCAG-compliant (WCAG 1.4.11 only covers interactive components)
- Clickable cards, selectable rows → must add a hover/focus state that meets 3:1 on its own
- Form controls → border required, because a shadow alone doesn't satisfy 1.4.11

**Elevation table:**

| Surface type | Depth signal |
|---|---|
| Card, modal, dropdown, sidebar, navbar, stat card | Box shadow, never a border. |
| Input, select, textarea, checkbox, radio | Border, per WCAG 1.4.11. |
| Card divider, table row separator | Internal 1px line |

Shell dividers use `box-shadow`, not `border`:
- Navbar bottom edge: `box-shadow: 0 1px 0 #e2e8f0`
- Sidebar right edge: `box-shadow: 1px 0 0 #e2e8f0`

## Z-index ladder

All components in the system use this fixed z-index scale. Never invent values outside it.

| Level | Value | Components |
|---|---|---|
| Shell chrome | `1` | `.app-sidebar`, which paints its right-edge shadow over `main`. |
| Sticky elements | `10` | Sticky table headers, floating labels |
| Tooltip | `10` | `.tooltip-content` |
| Dropdown | `50` | `.dropdown-menu` |
| Sticky navbar | `100` | `.app-navbar` when `position:sticky` / `position:fixed` |
| Modal backdrop | `200` | `.modal-overlay` |
| Modal | `201` | `.modal` (must be above its backdrop) |
| Toast / notification | `300` | Toasts sit above modals so system messages are always visible. |

If a future component needs a new layer, add it to this table instead of inventing a one-off value.

## Focus rings

**WCAG 2.4.13 (AA):** Focus indicator must have 3:1 contrast against adjacent color and cover at least the perimeter of the unfocused component at 2px thickness.

**System-wide pattern.** All interactive elements (buttons, inputs, nav items, tabs, dropdown items) use a semi-transparent glow.

```css
box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus-ring) 25%, transparent);
outline: none;
```

`--focus-ring` resolves to the brand accent colour. In the widget, `applyTheme()` in `src/client/core.js` sets it from the site's primary colour. The 25% alpha keeps the ring visually soft while the 3px spread satisfies WCAG 2.4.13 area requirements.

**Exceptions that use a solid outline only:**
- `.checkbox-input:focus-visible + .checkbox-box` → `outline: 2px solid var(--focus-ring)`. The visual element is a custom `<div>`, and a box-shadow wouldn't track its shape reliably.
- `.radio-input:focus-visible + .radio-dot-wrapper` follows the same rule.

**Status-state overrides** replace the default accent ring with a hue-matched ring:
- `.input-error:focus` → `box-shadow: 0 0 0 3px rgba(220,38,38,.25)`. The red hue matches the error border colour.
- `.input-success:focus` → `box-shadow: 0 0 0 3px rgba(22,163,74,.25)`. The green hue matches the success border colour.

Never use a fully opaque colour for the focus glow, because it fights the component's own border and shadow.

## Motion

`prefers-reduced-motion` is honoured globally in `dds.css`, which sets `animation-duration: 0.01ms` and `transition-duration: 0.01ms`. This makes animations imperceptibly fast rather than removing them. JS state machines still complete.

**Duration tokens:**

| Token | Duration | Use |
|---|---|---|
| `instant` | 75ms | Focus ring, micro-highlight |
| `fast` | 120ms | Button color, input border |
| `base` | 200ms | Dropdown, tooltip |
| `slow` | 300ms | Modal, drawer |

Never use durations above 400ms for UI responses. Users perceive anything longer as lag.

**Easing:**
- `enter` (`cubic-bezier(0.16, 1, 0.3, 1)`) for things entering the screen
- `exit` (`cubic-bezier(0.7, 0, 1, 1)`) for things leaving the screen
- `move` (`cubic-bezier(0.4, 0, 0.2, 1)`) for elements travelling through the frame
- `linear` for spinners and progress bars only

**Overlay pattern.** Use `visibility` and `opacity` instead of toggling `display`.

```css
/* Closed */
opacity: 0; visibility: hidden;
transition: opacity 200ms, visibility 0ms 200ms;

/* Open */
opacity: 1; visibility: visible;
transition: opacity 200ms, visibility 0ms;
```

`visibility:hidden` removes pointer events and hides from screen readers. `opacity:0` alone does neither.

**Never animate:** scroll parallax, resize/reflow, per-keystroke input feedback, hover-triggered content reveals on ambient elements.

## Typography

Sizes are on the **8px grid from 24px upward** (2px increments below 24px). Minimum is 12px. Never use `font-size < 1rem` on `<input>`, because iOS Safari zooms in on anything below 16px.

**Tracking responds to size.** Tightens at display sizes (Bringhurst), zero at body (Lupton), opens at small sizes (Material).

| Token | Size | Line-height | Letter-spacing |
|---|---|---|---|
| `5xl` | 48px | 52px | -0.022em |
| `4xl` | 40px | 44px | -0.018em |
| `3xl` | 32px | 40px | -0.014em |
| `2xl` | 24px | 32px | -0.010em |
| `xl` | 20px | 28px | -0.006em |
| `lg` | 18px | 26px | -0.003em |
| **`base`** | **16px** | **26px** | **0em** |
| `sm` | 14px | 22px | +0.006em |
| `xs` | 12px | 18px | +0.010em |

- `base` and below: line-height ≥ 1.5× (WCAG 1.4.12)
- Long-form containers: `max-w-prose` (65ch). The WCAG ceiling is 80ch, and Bringhurst's optimum is 45 to 75ch.
- **Exception:** uppercase labels always use positive tracking (0.05–0.09em) regardless of size

## Size scale

Buttons, inputs, and nav items share the 40px default height so they sit flush when paired inline. Height = `py × 2 + line-height` → `12px × 2 + 16px = 40px`.

| Size | Font | Height |
|---|---|---|
| sm | 14px | 32px |
| **default** | **16px** | **40px** |
| lg | 18px | 48px |

Nav items: `padding: .75rem`, `font-size: .875rem`, `line-height: 1rem` = 40px. Meets WCAG 2.5.5.

## Shape

Every rounded shape in Discuss is a squircle. There are no pills and no circles by default, so badges, tags, buttons, and avatars are all rounded squares.

- Round a corner with a radius token, `--radius-sm` through `--radius-2xl`, or `--radius-avatar` for avatars. Never use `rounded-full`, `9999px`, or `50%`.
- DDS switches on `corner-shape: squircle` where the browser supports it, which is Chrome and Edge 139 and later. A squircle needs about 1.5 times the radius to look as soft as a round corner, so the tokens grow there. Other browsers draw the same shapes with ordinary rounded corners.
- Radio buttons and spinners stay circles, with `corner-shape: round`. A circle is what tells people a control is a radio button, and a spinning squircle wobbles.
- Corners of 4px or less are too small to show the difference, so they can stay as plain values.

## Color rules

- Never invent color values. Use `--brand-50` through `--brand-900` or the neutral palette in `components.md`.
- Brand primary is `--color-primary-*` and `--brand-*` in `dds.css`. Never hardcode a hex. Use `var(--brand-600)` or `bg-primary-600`.
- Interactive text must pass APCA |Lc| ≥ 75. The 600 stop is calibrated for this. Don’t use 400 or 500 stops for text on white.
- Evaluate contrast against the **actual adjacent background**. `text-success-700` on `bg-success-100` means `#15803d` on `#dcfce7`, not on white. Status pairs are pre-validated.

## Component rules

- Use existing component classes: `.btn-primary`, `.card`, `.input`, `.badge-*`, `.alert-*`, etc.
- For new components, compose from existing classes + Tailwind utilities. Don’t add global CSS unless unavoidable.
- New interactive elements: build from `.checkbox-input` (hidden native control for a11y) + a custom visual div. Use `var(--duration-fast)` for transitions instead of hardcoding durations.

## ARIA minimums

These attributes are required for the listed components.

| Component | Required attributes |
|---|---|
| Modal (`.modal`) | `role="dialog"` + `aria-modal="true"` + `aria-labelledby="<title-id>"` on the `.modal` element |
| Disclosure trigger (dropdown, accordion) | `aria-expanded="true/false"` + `aria-controls="<panel-id>"` on the trigger button |
| Icon-only button (`.btn-icon`) | `aria-label="<action name>"`. The icon is decorative, so the label is the accessible name. |
| `<a>` used as a tab or nav control | `tabindex="0"`. Without it, keyboard users can't reach anchors that lack an `href`. |
| Modal close button | `aria-label="Close"`. The × glyph isn't a reliable accessible name. |

`aria-expanded` must be kept in sync by JS. Set `"true"` when the controlled element is open, `"false"` when closed. Do not omit it after the first toggle.

## App shell layouts

Two variants. Pick one.

### Navbar only

```html
<div class="app">
  <header class="app-navbar">
    <a class="navbar-brand" href="#"><!-- logo --></a>
    <nav style="display:flex;gap:.25rem;margin-left:2rem">
      <a class="navbar-item active" href="#">Dashboard</a>
    </nav>
    <div style="margin-left:auto;display:flex;gap:.5rem">
      <button class="btn btn-primary btn-sm">Action</button>
    </div>
  </header>
  <main class="app-content">…</main>
</div>
```

### Navbar + Sidebar

```html
<div class="app">
  <header class="app-navbar">
    <a class="navbar-brand" href="#"><!-- logo --></a>
    <button class="btn btn-icon" id="menuBtn" style="display:none" aria-label="Open menu">
      <i data-lucide="menu"></i>
    </button>
  </header>
  <div class="app-body">
    <nav class="app-sidebar"><!-- nav items --></nav>
    <main class="app-content"><!-- content --></main>
  </div>
</div>
```

```css
html, body    { height: 100%; overflow: clip; }
.app          { display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
.app-navbar   { height: 52px; flex-shrink: 0; display: flex; align-items: center;
                padding: 0 1rem; box-shadow: 0 1px 0 #e2e8f0; }
.app-body     { display: flex; flex: 1; min-height: 0; }
.app-sidebar  { width: 200px; flex-shrink: 0; overflow-y: auto;
                box-shadow: 1px 0 0 #e2e8f0; z-index: 1; }
.app-content  { flex: 1; min-height: 0; overflow-y: auto; }
```

**Three rules required to prevent the blank-gap bug:**
1. `overflow: clip` on `html, body`, because `overflow: hidden` doesn’t block programmatic `scrollTop` shifts and `clip` does
2. `flex-direction: column` on `.app`
3. `min-height: 0` on `.app-content`, because flex items default to `min-height: auto`, which lets them overflow `100vh`

On mobile (`< 768px`, sidebar variant): sidebar becomes a fixed drawer from the right. `translateX(100%)` closed, `translateX(0)` open. Dismiss via backdrop or **Escape** (WCAG 2.1 SC 1.4.13).

Sidebar active item: track with a scroll listener on `.app-content`. Anchor clicks must scroll `.app-content` directly, never `body`.

## Dark mode

Dark mode is a `.dark` class on `<html>`. The OS preference sets the initial state, and a stored preference wins. The Discuss dashboard doesn't switch to dark mode yet. The widget's dark mode is built from the `.dark` rules in `dds.css`. `scripts/dark-styles.cjs` puts the ones the widget uses into its script, and the widget applies them when the site passes a `darkSelector`.

```js
const stored = localStorage.getItem('theme');
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
if (stored === 'dark' || (!stored && prefersDark)) document.documentElement.classList.add('dark');
```

**Architecture:** components consume semantic tokens (`--surface-base`, `--surface-inset`, `--surface-overlay`, `--text-primary` to `--text-subtle`, `--border-default`, `--border-subtle`, `--accent-fg`, etc.). Never hardcode dark colours per component. Fix the token and let everything inherit.

**Token families:**
- Surfaces: `--surface-base`, `--surface-inset`, `--surface-overlay`
- Text: `--text-primary` through `--text-subtle`
- Boundaries: `--border-default`, `--border-subtle`, `--focus-ring`
- Accent: `--accent-fg`, `--accent-surface`, `--on-primary`, `--on-success`, `--on-danger`

**Border tokens in light mode** are static design-intentional values (not OKLCH-derived):
```css
:root {
  --border-default:         #cbd5e1;  /* slate-300 */
  --border-subtle:        #e2e8f0;  /* slate-200 */
  --border-control: #cbd5e1;
}
```
In dark mode, the `.dark` token set in `dds.css` replaces them, in the dashboard and the widget alike.

**Never use `color-mix()` or rgba alpha-blending for status colors in dark mode.** Use opaque fills + derived `on-*` text colors.

**Contrast requirements:**
- Meaningful text: 4.5:1 (WCAG 1.4.3)
- Large text: 3:1
- UI boundaries, focus rings, inputs: 3:1 (WCAG 1.4.11 / 2.4.13)
- Secondary APCA check: |Lc| ≥ 75 body text, ≥ 60 large text, ≥ 45 non-text UI

**For side-by-side light/dark previews**, use `.theme-light` and `.theme-dark` isolation classes. They re-declare all semantic tokens so the subtree ignores the `html.dark` ancestor.

## One primary action per surface

Every screen, panel, modal, or card has at most **one** `.btn-primary`.

| Context | Primary | Secondary |
|---|---|---|
| Form with Save + Cancel | `btn-primary` on Save | `btn-secondary` on Cancel |
| Modal with destructive action | `btn-danger` on Archive | `btn-secondary` on Cancel |
| Card with multiple actions | `btn-primary` on main CTA | everything else secondary or icon-only |

If you’re reaching for two primary buttons, the surface is doing two jobs, so split it.

## Error recovery

Every error state needs three things at once:
1. **Signal.** Colour and an icon, never colour alone (WCAG 1.4.1).
2. **Statement.** Specific error text ("Email must include an @", not "Invalid input").
3. **Recovery affordance.** `field-help-text` with a format example or the next step.

`field-shake` (400ms oscillation) fires once per validation attempt. Never on keystroke, never on load.

Use `field-help-text` before submission for inputs with non-obvious formats. Auto-correct (trim whitespace, normalize case) must surface what changed instead of silently corrupting input.

## Files

| File | Purpose | Edit when |
|---|---|---|
| `dds.css` | Tokens (`@theme`), component classes, and dark mode. | Changing the brand hue, adding a token, or adding or changing a component. |
| `admin.css` | Dashboard-only overrides on top of DDS. Builds to `public/admin/admin.css`. | Styling something only the dashboard has. |
| `client.css` | Widget entry point. `scripts/build-client-css.cjs` builds it, with `src/client/widget.css`, into `public/client.css`. | Changing how DDS reaches the widget. |
| `components.md` | Full component reference. | Adding a component or documenting a new pattern. |

`dds.css` defines the tokens, the component classes consume them, and `components.md` documents the classes.
