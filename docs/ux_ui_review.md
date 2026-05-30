# PilotLog — UI/UX Design Review & Improvement Plan

> Branch: `ux-ui-review` · Method: Anthropic **frontend-design** skill (`.claude/skills/frontend-design`)
> Status: **P0 + P1 implemented** on this branch (commits `style(design-system)…` and
> `feat(ui): glass-cockpit…`). P2 items in §6 remain open. Direction: Glass Cockpit EFB;
> signature accent: avionics amber `#FFB000`. The §6 table marks what's shipped vs. pending.

## Implementation status

- **P0 — foundations (done):** Chakra Petch / Hanken Grotesk / JetBrains Mono type system
  (Inter removed); CSS-variable palette + amber signature accent + navy elevation ramp;
  fixed atmospheric backlit-bezel background; `.panel`/`.panel-raised` milled-bezel depth;
  `.lamp` annunciators, `.btn-amber`, `.reveal`/`.reveal-stagger`; global amber focus ring;
  `prefers-reduced-motion` guard.
- **P1 — applied to the app (done):** every flat card → `.panel`/`.panel-raised`; blue→amber
  across nav/buttons/pills/links/focus/checkboxes (semantic SEP `#60A5FA` kept); TabBar amber
  active indicator + lamp + display wordmark; SyncStatus lamp; **Overview AnnunciatorStrip**
  (LAPL/SPL legal + per-aircraft currency); TrafficLight / PracticeIndicator / AircraftCard
  status → annunciator lamps; Extrapolation + AnnualSummary current-year → amber; display-font
  section headings; staggered page-load reveal per tab; Chart.js restyle; amber first-run/auth
  brand. Compliance logic and the Keychain `<form>` untouched; no new npm packages.
- **P2 — pending:** instrument gauges (radial/arc) for compliance & extrapolation; table
  hover/sticky-header/totals-bar; in-panel delete confirms replacing `window.confirm`;
  de-emoji to inline SVG/lucide marks; deeper SetupScreen card differentiation.

---

## 1. How this was evaluated

The frontend-design skill asks four questions before anything else — *purpose, tone,
constraints, differentiation* — and then judges the result against five axes: **typography,
color & theme, motion, spatial composition, and background/atmosphere**. Its hard rule:
avoid "generic AI" aesthetics — overused fonts (Inter/Roboto/system), timid evenly-spread
palettes, predictable card-stack layouts, zero atmosphere.

I read every rendered surface to ground this review:

- Shell & nav: `layout/AppShell.jsx`, `layout/TabBar.jsx`, `layout/SyncStatus.jsx`
- Overview: `overview/ComplianceTable.jsx`, `TrafficLight.jsx`, `PracticeIndicator.jsx`, `AnnualSummary.jsx`, `Extrapolation.jsx`
- Log: `log/LogTab.jsx`, `FlightTable.jsx`, `FlightRow.jsx`, `FlightForm.jsx`, `MonthlyChart.jsx`, `YearSelector.jsx`, `PilotSelector.jsx`
- Aircraft: `aircraft/AircraftTab.jsx`, `AircraftCard.jsx`
- Settings: `settings/*` (entity/license/pilot forms)
- First-run: `mode/SetupScreen.jsx`, `auth/LoginScreen.jsx`
- Foundations: `tailwind.config.js`, `src/index.css`, `index.html`

---

## 2. Honest audit of the current design

**What's genuinely good (keep it):**

- A *real* concept exists — "aviation instrument panel" (`Section 8.1`). That's a defensible,
  domain-true point of view, which is rarer than it sounds. We should **amplify** it, not discard it.
- Disciplined data typography: `font-mono` (JetBrains Mono) for every number is the right call —
  instruments use monospace, and it reads as intentional.
- Status semantics are consistent: green/amber/red `VALID/WARNING/INVALID` and
  `GOOD/FAIR/LOW` reuse one palette; the new `PracticeIndicator` correctly defers to `TrafficLight`'s colors.
- Accessibility basics are already present: `aria-current`, `role="status"`, `aria-label` on icon
  buttons, real `<form>` semantics, focus-visible borders.

**Where it reads as "competent but generic dark dashboard" (the skill's target to fix):**

1. **Inter is the body font.** The skill names Inter explicitly as an aesthetic to avoid. It's the
   single biggest "this was generated" tell. (`index.html:26`, `tailwind.config.js:31`, `index.css:17`)
2. **One flat surface, repeated.** Almost every container is the identical token:
   `bg-[#1C2B3A] border border-[#2A3F52] rounded-xl`. Overview, Log, Aircraft, Settings are all
   vertical stacks of the same card. No depth, no hierarchy of importance, no figure/ground.
3. **The accent blue (`#3B82F6`) is everywhere.** Active tab, year pills, projected-hours numbers,
   focus rings, links, Setup/Login accents, primary buttons. The skill warns against *timid,
   evenly-distributed palettes*: when one color means "everything," it means nothing. The genuinely
   meaningful colors (the status greens/ambers/reds) have to fight blue for attention.
4. **Zero motion.** Only the sync dot pulses. No page-load orchestration, no value transitions, no
   hover affordance beyond color swaps. The skill calls out *one well-orchestrated load* as
   high-impact delight that's currently absent.
5. **Flat backgrounds.** Solid `#0F1923` with no atmosphere — no panel texture, vignette, bezel, or
   depth. The "instrument panel" never actually looks like a panel.
6. **The hero moment is a table.** The most important question a pilot has — *"am I legal / current
   right now?"* — is answered by reading rows in a table. There's no at-a-glance annunciator.
7. **Emoji as brand/iconography.** `✈`, `📱`, `🔄` (SetupScreen, headers) render inconsistently
   across platforms and undercut a "refined avionics" tone where lucide icons are used elsewhere.

---

## 3. Proposed aesthetic direction — **"Glass Cockpit EFB"**

Commit harder to the concept the app already gestures at. Not "a dark dashboard that happens to be
navy," but a believable **Electronic Flight Bag / glass-cockpit** instrument surface: layered panel
depth, annunciator-style status, instrument-grade typography, restrained purposeful motion (needle
sweeps / value roll-ups), and a **dominant near-monochrome navy field where status colors are the
sharp accents** — exactly the "dominant color with sharp accents" the skill prefers.

This is intentional, domain-authentic, and *differentiating*: no generic SaaS template looks like a
PFD. It also reuses the existing palette's bones, so it's evolution, not a rewrite.

**The one unforgettable thing:** the Overview opens with a **status annunciator strip** — a row of
backlit "lamps" (LAPL · SPL · each aircraft) that answer airworthiness in <1 second, like a cockpit
warning panel — with the needles/values animating in on load.

---

## 4. Design-system changes (foundations)

These are the highest-leverage, lowest-surface-area moves.

### 4.1 Typography — replace Inter, pair a display + body + data trio
- **Display / headings & instrument labels:** a squared, technical, aeronautical face —
  **Chakra Petch** or **Saira Semi Condensed** (HUD/aviation character). Used for card titles, the
  brand wordmark, annunciator labels, big readouts.
- **Body / UI prose:** a characterful grotesque that is *not* Inter/Roboto — **Hanken Grotesk** or
  **Archivo**. Warmer and more distinctive while staying legible at small sizes.
- **Data / numerics:** keep **JetBrains Mono** (it's already distinctive and correct for instruments)
  — or, for more "avionics readout" character, **Martian Mono** / **Spline Sans Mono**. Recommend
  keeping JetBrains Mono to limit change.
- Implementation: a one-line Google Fonts swap in `index.html` + `fontFamily` update in
  `tailwind.config.js`. **No npm package.** Add `display` family token so headings ≠ body.

### 4.2 Color — role-based discipline + a signature accent
- Promote the existing named tokens (`cockpit.*`, `status.*`, `accent.*`) into **CSS custom
  properties** on `:root` (the skill explicitly favors CSS variables) and migrate components off
  literal hex over time. One source of truth enables themes and consistency.
- **Demote blue from "everything" to "interactive affordance only"** (buttons, focus, links, active
  tab). Give the brand a **signature instrument accent** distinct from generic blue — e.g. a
  phosphor **cyan-teal** (`~#5EE6C6`) or classic avionics **amber**, used sparingly for the wordmark,
  active needles, and key readouts. Let green/amber/red own "status."
- Define a 2–3 step navy elevation ramp (`field` → `panel` → `panel-raised`) instead of one surface,
  so importance is expressible.

### 4.3 Depth & atmosphere (make it a *panel*)
- App background: replace flat `#0F1923` with a subtle **radial vignette + faint engraved grid /
  fine noise texture** (CSS gradients + an inline SVG/data-URI; no asset, no dep) to evoke a backlit
  instrument bezel.
- Cards become **panels**: 1px top inset highlight (light border-top), soft outer drop shadow, and a
  hairline inner shadow — the "milled bezel" look — instead of a single flat border.
- Status badges (`TrafficLight`, `PracticeIndicator`, aircraft status) → **annunciator lamps**: a
  beveled, faintly-glowing capsule (color-matched box-shadow "bloom") that reads as a lit indicator.

### 4.4 Motion (CSS-only — respect the no-deps rule)
- **Page-load orchestration:** staggered fade + translateY reveal of the cards on each tab
  (`animation-delay` increments). This is the skill's "one well-orchestrated load" — the single
  biggest perceived-quality win.
- **Value transitions:** roll/sweep big readouts (Projected Hours, compliance gauges) on mount.
- **Micro-interactions:** card hover lift, active-tab indicator slide, year-pill press, button press.
- Gate everything behind `@media (prefers-reduced-motion: reduce)`.

---

## 5. Screen-by-screen improvements

### 5.1 Overview — *the* priority screen
- **Add an Annunciator Strip** at the top: compact lamps for LAPL, SPL, and each aircraft's currency
  (green/amber/red), each with a one-word state. Answers "am I good?" instantly; the detailed
  `ComplianceTable`s stay below for the "why."
- Turn each license's `TrafficLight` into an **instrument-style status gauge** (e.g. a radial/arc
  "currency meter" showing PIC-hours progress toward the 12h floor), with the legal pass/fail rows
  beneath. The compliance *logic* is untouched — purely presentational.
- `Extrapolation` projected numbers → **bezelled instrument readouts** (or a small radial gauge for
  "% of typical year"), with a mount roll-up animation. Currently two flat blue numbers in boxes.
- Establish hierarchy: hero strip (full-bleed) → compliance gauges (2-up) → annual table (data-dense,
  intentionally plainer) → extrapolation. Break the uniform vertical stack.

### 5.2 Log
- `FlightTable` is the data-dense core — keep it legible, but: zebra/hover row affordance, sticky
  header on scroll, and treat the **TOTALS** row as an instrument summary bar (subtle top glow).
- `YearSelector` pills → segmented "frequency selector" styling consistent with the panel bezel;
  active pill uses the signature accent, not blue-on-blue.
- `MonthlyChart`: restyle Chart.js to the system — grid `#2A3F52` is fine, but set bar colors to the
  SEP/UL tokens with subtle gradients, rounded bar caps, panel-matched tooltip, and a title font
  swap. (Config-only; Chart.js already present.)
- `FlightForm` / `PilotSelector`: the modal is functional but plain. Add a panel-grade header, clearer
  section grouping (times vs. credit-hours vs. crew), and the warning chips styled as caution
  annunciations. The `PilotSelector` dropdown deserves a more deliberate elevated-panel treatment.

### 5.3 Aircraft
- `AircraftCard` is the most "card-like" surface — give it the strongest instrument identity: tail
  number (`registration`) as a prominent display-font readout, the SEP→license relation as a small
  routed label, and the 4-up stats as mini gauge readouts. Status badge → annunciator lamp.
- Empty state: dress it up as a "no aircraft on file" instrument message rather than plain text.

### 5.4 Settings
- Long form-heavy screen — introduce section dividers with instrument-label styling and consistent
  field chrome. Replace `window.confirm` deletes (Aircraft/Airport/Pilot) with an in-panel confirm
  affordance matching the `ModeSwitchCard` pattern already in the app (consistency + better UX).
- License "Flight Practice Targets" inputs: group as a labeled sub-instrument with the validation
  error styled as a caution lamp.

### 5.5 First-run & auth (SetupScreen, LoginScreen)
- These are the first impression — invest here. Replace emoji (`✈`/`📱`/`🔄`) with a real wordmark +
  lucide/inline-SVG icons. Add the atmospheric background and a staggered entrance.
- SetupScreen mode cards: make the two choices feel like distinct instrument selections (iconography,
  hover bezel-glow), not two identical gray cards.
- LoginScreen: a single centered "panel" with bezel depth; keep the exact `<form>`/autocomplete
  semantics intact (Keychain compatibility is load-bearing — see §7).

### 5.6 Shell & navigation
- Desktop sidebar (`TabBar` ≥1024px): give it a left-rail "instrument bezel" identity; brand as a
  tail-number-styled wordmark. Active item gets a sliding accent indicator + lamp dot.
- Mobile bottom bar: active-tab lift/indicator; safe-area padding for iOS home indicator.
- Header `SyncStatus`: already good conceptually; restyle the dot as an annunciator lamp and add a
  subtle label transition.

---

## 6. Prioritized roadmap

| Pri | Change | Surface | Effort | Why first |
|-----|--------|---------|--------|-----------|
| **P0** | Swap Inter → display+body pairing; add `display` font token; promote palette to CSS variables | `index.html`, `tailwind.config.js`, `index.css` | S | Biggest "de-generic" win; unblocks everything else |
| **P0** | Panel depth treatment (bezel border/shadow) + atmospheric background | `index.css` + shared card classes | S–M | Instantly makes it feel like an instrument, not a template |
| **P0** | Color role discipline: blue = interactive only; introduce signature accent | tokens + component sweep | M | Lets status colors finally dominate where they matter |
| **P1** | Page-load staggered reveal + reduced-motion guard | per-tab wrappers / utility | S | The single highest perceived-quality moment |
| **P1** | Overview annunciator strip + status gauges | `overview/*` | M–L | The "unforgettable" differentiator; the hero |
| **P1** | Annunciator-lamp badges (`TrafficLight`, `PracticeIndicator`, aircraft status) | 3 components | S | Cohesive status language; reuses existing logic |
| **P2** | `AircraftCard` instrument identity; `Extrapolation` readouts | `aircraft/*`, `overview/Extrapolation.jsx` | M | High-visibility polish |
| **P2** | Chart restyle; table hover/sticky/totals bar; YearSelector | `log/*` | M | Data screens feel native to the system |
| **P2** | SetupScreen/LoginScreen first-impression pass; de-emoji | `mode/*`, `auth/*` | M | First-run delight |
| **P2** | In-panel delete confirms replacing `window.confirm` | `settings/*`, `log/LogTab.jsx` | S–M | Consistency + UX |

S ≈ <½ day · M ≈ ~1 day · L ≈ multi-day. Suggest landing all **P0** together (a coherent "design
system" commit), then P1, then P2 — each as its own commit, mirroring the project's one-concern-per-
commit convention.

---

## 7. Constraints & guardrails (must not break)

- **No new npm packages.** (Plan §18 / extension rules.) → Motion is **CSS-only**, not the Motion
  library. Fonts come via the existing Google Fonts `<link>`, not a package. Charts stay on Chart.js.
- **Keychain-critical login.** `LoginScreen` must remain a real `<form>` with the existing
  `autocomplete` attributes and submit event (Section 5.1). Restyle freely; do not restructure the form.
- **Compliance logic is sacrosanct.** All Overview/Aircraft changes are **presentational** — no edits
  to `compliance.js`, `aircraft-stats.js`, thresholds, or the seeded requirement values.
- **Accessibility ≥ current.** Preserve `aria-current`/`role`/`aria-label`; keep AA contrast on the
  new palette (re-check amber/green text on dark); honor `prefers-reduced-motion`; keep keyboard nav.
- **Bundle budget < 500 kB gz** (currently ~182 kB). CSS-only motion + web fonts don't touch the JS
  budget. Verify after the font swap that no layout shift regresses.
- **PWA coherence.** If the background base color changes, update `<meta name="theme-color">`,
  `manifest` `theme_color`/`background_color`, and `index.css` body bg (anti-white-flash) together.
- **Keep the literal-hex → token migration incremental.** CLAUDE.md notes components currently copy
  literal hex from the plan; migrating to CSS variables is a feature of this plan, done component-by-
  component to avoid a risky big-bang diff.

---

## 8. Open choices for you (before any implementation)

1. **Direction:** commit to "Glass Cockpit EFB" (recommended), or prefer a different tone (e.g.
   ultra-minimal editorial, or warmer/lighter)? The skill supports either pole — it just wants one.
2. **Font pairing:** Chakra Petch + Hanken Grotesk, or Saira Semi Condensed + Archivo? (Both avoid
   Inter; I can render side-by-side samples.)
3. **Signature accent:** phosphor cyan-teal vs. avionics amber vs. keep-but-restrict blue.
4. **Light theme?** Currently dark-only. EFBs often have a high-brightness "day mode." Worth a token
   architecture that allows it later, even if we ship dark first.
5. **Scope of first pass:** P0 only (foundations) as a safe, high-impact starting commit — or P0+P1?

Answer these and I'll produce the implementation commits (one concern each), starting with the P0
design-system foundation.
