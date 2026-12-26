# Project Theme & Design System (`THEME.md`)

> **Project:** Bangladesh Job-Exam Preparation App (`chakri-prep` — BCS, SI, Bank, etc.)  
> **Primary Language:** Bangla first (`bn`), English second (`en`)  
> **UI Direction:** **Mobile-first**, calm, trustworthy, high-legibility academic green aesthetic designed for long MCQ practice and reading sessions on smartphones as well as desktop.

---

## 1. Color Palette — "Academic Emerald" (Best Green Variant)

We use an **Emerald-Forest** palette paired with **subtle mint-tinted slate neutrals**. It avoids harsh neon greens and heavy dark muddiness, keeping eye strain low during long study sessions.

### 1.1 Brand & Accent Greens

| Token | Hex | Tailwind Equivalent | Usage |
| :--- | :--- | :--- | :--- |
| `--color-primary` | `#059669` | `emerald-600` | Primary buttons, active navigation, links, brand accents |
| `--color-primary-hover` | `#047857` | `emerald-700` | Button hover states, high-contrast small text on white (`5.48:1`) |
| `--color-primary-active` | `#065F46` | `emerald-800` | Pressed states, deep headers, dark badges |
| `--color-primary-light` | `#10B981` | `emerald-500` | Progress bars, streaks, dark-mode primary accents |
| `--color-primary-soft` | `#ECFDF5` | `emerald-50` | Selected MCQ option fill, active sidebar pill, subtle callouts |
| `--color-primary-tint` | `#D1FAE5` | `emerald-100` | Soft badge backgrounds, hover tints on light surfaces |
| `--color-primary-border` | `#A7F3D0` | `emerald-200` | Borders for selected cards and active green callouts |
| `--color-accent-teal` | `#0D9488` | `teal-600` | Secondary accents, analytics charts, category tags |

> **Accessibility Rule:** When placing **small white text** (`< 14px` regular) on a green button or badge, prefer `#047857` (`emerald-700`) or use `font-semibold` on `#059669` (`emerald-600`) to ensure crisp WCAG AA readability.

### 1.2 Neutral Surfaces & Text

#### Light Mode (Default)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-page` | `#F8FAF9` | Main app background (soft cool-mint off-white; gentler than `#FFFFFF`) |
| `--bg-surface` | `#FFFFFF` | Cards, MCQ containers, modals, dropdowns |
| `--bg-muted` | `#F1F5F3` | Input fills, disabled containers, table headers, hover rows |
| `--border-default` | `#E2E8E5` | Card borders, dividers, subtle input outlines |
| `--border-strong` | `#CBD5D0` | Focused/active input borders, stronger separators |
| `--text-primary` | `#0F172A` | Headings, question stems, body copy |
| `--text-secondary` | `#475569` | Subtitles, metadata, secondary labels |
| `--text-muted` | `#64748B` | Placeholders, timestamps, helper hints |

#### Dark Mode (`class="dark"`)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-page` | `#0B1210` | Deep forest-obsidian page background |
| `--bg-surface` | `#111C18` | Cards, panels, MCQ containers |
| `--bg-muted` | `#172620` | Inputs, hover states, elevated surfaces |
| `--border-default` | `#22362E` | Card and divider borders |
| `--border-strong` | `#2F4B40` | Active borders |
| `--color-primary` | `#10B981` | Primary CTAs and highlights in dark mode |
| `--color-primary-soft` | `#064E3B` | Selected MCQ option fill in dark mode (with `#34D399` border) |
| `--text-primary` | `#F1F5F9` | Primary text |
| `--text-secondary` | `#94A3B8` | Secondary text |
| `--text-muted` | `#64748B` | Muted hints |

### 1.3 Semantic & Exam Status Colors

| State | Text / Icon | Background (Light) | Border | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Correct / Pass** | `#15803D` | `#DCFCE7` | `#86EFAC` | Correct MCQ answer, passed mock test |
| **Wrong / Error** | `#B91C1C` | `#FEE2E2` | `#FCA5A5` | Incorrect answer, validation errors |
| **Review / Warning** | `#B45309` | `#FEF3C7` | `#FCD34D` | Flagged question, low time alert, negative marking notice |
| **Info / Explanation** | `#0369A1` | `#E0F2FE` | `#7DD3FC` | Solution explanations, study tips |

---

## 2. Typography & Bangla Text Rules

### 2.1 Font Stack (`next/font/google`)

Pair **`Inter`** (clean Latin letters & digits) with **`Noto Sans Bengali`** (clean Bangla glyphs & conjuncts / যুক্তবর্ণ), plus **`JetBrains Mono`** for timers and code.

- **Primary Sans (`--font-sans`):** `'Inter', 'Noto Sans Bengali', system-ui, sans-serif`
  *(The font files live in `frontend/src/app/fonts/` and are loaded with `next/font/local`, so a build never needs Google Fonts. Load both `Inter` and `Noto Sans Bengali` as CSS variables `--font-inter` and `--font-bengali`, and combine them so English/numbers use `Inter` and Bangla automatically uses `Noto Sans Bengali`.)*
- **Monospace (`--font-mono`):** `'JetBrains Mono', ui-monospace, monospace` — used for exam timers, question numbers, and scores.

### 2.2 Responsive Type Scale & Line Heights (Mobile-First)

Bangla script has tall matras (মাত্রা) and diacritics (`ু`, `ূ`, `ৃ`, `ঁ`). Never use tight English line-heights or positive letter-spacing on Bangla text. Always define **mobile size first**, then scale up from `md:` (`768px+`).

| Element | Mobile (`< 768px`) | Desktop (`>= 768px`) | Weight | Line Height | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Page Title (`h1`)** | `22px–24px` (`text-2xl`) | `28px–32px` (`md:text-[2rem]`) | `700` | `1.3` | Never below `1.25` for Bangla |
| **Section Heading (`h2`)** | `18px–20px` (`text-lg`) | `22px–24px` (`md:text-2xl`) | `600` | `1.35` | Clear section breaks |
| **Card Title (`h3`)** | `16px` (`text-base`) | `18px` (`md:text-lg`) | `600` | `1.4` | Dashboard cards, module headers |
| **MCQ Question Stem** | `16px` (`text-base`) | `17px–18px` (`md:text-lg`) | `500` | `1.75` | Comfortable reading width (`max-w-[68ch]`) |
| **Body / MCQ Options** | `15px–16px` (`text-[15px]`) | `16px` (`md:text-base`) | `400` | `1.7` | Never smaller than `14px` for Bangla body |
| **Form Inputs (`input`/`select`)** | `16px` (`text-base`) | `15px–16px` | `400` | `1.5` | Keep `>= 16px` on mobile to prevent iOS auto-zoom |
| **Secondary / Meta** | `13px–14px` (`text-sm`) | `14px` (`text-sm`) | `400–500` | `1.5` | Badges, helper text, breadcrumbs |
| **Caption / Micro** | `12px` (`text-xs`) | `12px` (`text-xs`) | `500` | `1.4` | Minimum allowed font size |

### 2.3 Strict Bangla Typography Rules

1. **No positive `letter-spacing` on Bangla:** Always keep `letter-spacing: 0` (`tracking-normal`) on Bangla text; `tracking-wide` breaks matra connections.
2. **Use `tabular-nums` for numbers:** Apply `font-variant-numeric: tabular-nums` (`tabular-nums` in Tailwind) on exam countdown timers, scores, ranks, and progress percentages.
3. **Readable line length:** Keep long explanations and article paragraphs within `60ch–72ch`.

---

## 3. Mobile-First Layout, Breakpoints & Touch Ergonomics

Since most learners access the platform from smartphones (`360px–430px` viewports), **every screen must be designed mobile-first** and scaled up progressively:

- **Breakpoints (Tailwind):** Base (`< 640px` mobile) → `sm:` (`640px`) → `md:` (`768px`) → `lg:` (`1024px`) → `xl:` (`1280px`).
- **No Horizontal Overflow:** Never let any page, chart, table, or code/Bangla string force horizontal scrolling (`w-full max-w-screen-xl mx-auto px-4 sm:px-6`, `overflow-x: clip` on `html, body`).
- **Responsive Spacing & Grids:**
  - Card padding: `p-4 sm:p-6`; grid/list gap: `gap-3 sm:gap-5`.
  - Grids stack on mobile (`grid-cols-1`) and expand on larger screens (`sm:grid-cols-2 lg:grid-cols-3`).
- **Touch Targets (Thumb-Friendly):**
  - All interactive controls (buttons, tabs, icon buttons, pagination pills) must be at least **`44px × 44px`** (`min-h-[44px] min-w-[44px]`).
  - MCQ option rows must be at least **`48px`** tall (`min-h-[48px]`) with at least **`10px–12px`** (`gap-2.5` or `gap-3`) spacing so users do not mis-tap during timed exams.
- **Navigation & Sticky Exam Bars:**
  - **Mobile (`< lg`):** Compact top header + sticky bottom navigation bar (4–5 main destinations) or slide-over drawer, keeping key actions in thumb reach (respecting `env(safe-area-inset-bottom)`).
  - **Desktop (`>= lg`):** Persistent left sidebar + top bar.
  - **Exam Mode:** Sticky compact top bar (timer + question counter) and sticky bottom action bar on mobile (`পূর্ববর্তী`, `রিভিউ`, `পরবর্তী / জমা দিন`).
- **Responsive Tables & Modals:**
  - Wide tables (exam history, admin CRUD lists) must render as **stacked summary cards on mobile (`< md`)** or use a clean `overflow-x-auto` wrapper with readable cell padding.
  - Filters and modals should appear as full-width bottom sheets on mobile (`rounded-t-2xl sm:rounded-xl`) and centered dialogs on desktop.
- **Border Radius & Borders:**
  - Cards & Panels: `12px` (`rounded-xl`); Buttons, Inputs & MCQ Options: `8px` (`rounded-lg`); Pills & Badges: `9999px` (`rounded-full`).
  - Default cards: `1px solid var(--border-default)` with `shadow-xs` (`0 1px 2px rgba(15, 23, 42, 0.04)`).
  - Elevated modals/popovers: `shadow-lg` (`0 10px 25px -5px rgba(15, 23, 42, 0.08)`).
- **Focus Ring:** Always visible for keyboard accessibility: `outline: 2px solid #10B981; outline-offset: 2px;` (`focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2`).

---

## 4. Core Component Patterns

- **Primary Button:** `#059669` bg (`hover: #047857`), `#FFFFFF` text, `font-semibold`, `rounded-lg`, `min-h-[44px] px-4 w-full sm:w-auto` (full-width CTAs on mobile forms/modals when appropriate).
- **Secondary Button:** `#FFFFFF` bg (`dark: #172620`), `1px solid #E2E8E5`, `#0F172A` text, `hover:bg-[#F1F5F3]`, `min-h-[44px] px-4`.
- **MCQ Option Row:**
  - Default: `#FFFFFF` bg, `1px solid #E2E8E5`, `rounded-lg`, `p-3.5 sm:p-4`, `min-h-[48px]`, `text-[15px] sm:text-base`.
  - Hover: `#F8FAF9` bg, `#CBD5D0` border.
  - Selected: `#ECFDF5` bg, `1.5px solid #059669`, `#065F46` text.
  - Correct / Wrong: Use the semantic status tokens in Section 1.3.

---

## 5. Ready-to-Use CSS Variables (`globals.css`)

Copy or import these variables when setting up the frontend (`Next.js` + `Tailwind CSS`):

```css
:root {
  --bg-page: #F8FAF9;
  --bg-surface: #FFFFFF;
  --bg-muted: #F1F5F3;
  --border-default: #E2E8E5;
  --border-strong: #CBD5D0;

  --text-primary: #0F172A;
  --text-secondary: #475569;
  --text-muted: #64748B;

  --color-primary: #059669;
  --color-primary-hover: #047857;
  --color-primary-active: #065F46;
  --color-primary-light: #10B981;
  --color-primary-soft: #ECFDF5;
  --color-primary-tint: #D1FAE5;
  --color-primary-border: #A7F3D0;
  --color-accent-teal: #0D9488;

  --color-success: #15803D;
  --color-success-bg: #DCFCE7;
  --color-error: #B91C1C;
  --color-error-bg: #FEE2E2;
  --color-warning: #B45309;
  --color-warning-bg: #FEF3C7;
  --color-info: #0369A1;
  --color-info-bg: #E0F2FE;

  --font-sans: var(--font-inter), var(--font-bengali), system-ui, -apple-system, sans-serif;
  --font-mono: var(--font-jetbrains-mono), ui-monospace, monospace;
}

.dark {
  --bg-page: #0B1210;
  --bg-surface: #111C18;
  --bg-muted: #172620;
  --border-default: #22362E;
  --border-strong: #2F4B40;

  --text-primary: #F1F5F9;
  --text-secondary: #94A3B8;
  --text-muted: #64748B;

  --color-primary: #10B981;
  --color-primary-hover: #34D399;
  --color-primary-active: #059669;
  --color-primary-soft: #064E3B;
  --color-primary-tint: #065F46;
  --color-primary-border: #047857;
}

html,
body {
  overflow-x: clip;
}

body {
  min-height: 100dvh;
  background-color: var(--bg-page);
  color: var(--text-primary);
  font-family: var(--font-sans);
  line-height: 1.7;
  letter-spacing: 0;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
}
```

---

## 6. Zero-Loading-Issue UX & High-Scale UI Performance (100K–1M Users)

To support **1–10 lakh concurrent/daily learners**—many on budget Android phones and 3G/unstable mobile data—every screen MUST feel instantaneous and never freeze behind blocking spinners:

1. **Zero-CLS Dimension-Matched Skeletons (Never Full-Page Spinners):**
   - Use structural skeleton placeholders (`animate-pulse bg-[var(--bg-muted)] rounded-lg`) whose height and layout **exactly match** the loaded card, header, and MCQ option rows (`min-h-[48px]`) so Cumulative Layout Shift (`CLS`) stays near `0`.
   - Wrap secondary sections (e.g., `সম্পর্কিত প্রশ্ন`, analytics charts, streak history) in independent `<Suspense>` boundaries so the core question or dashboard renders immediately.
2. **Instant Optimistic Feedback (`< 16ms` Response):**
   - Selecting an MCQ option, toggling a bookmark, or marking a question for review MUST immediately apply the selected/saved visual state in local UI before the server request completes.
   - During network drops or offline exam mode, show a compact, non-blocking emerald/amber status pill (e.g., `অফলাইন, উত্তর সংরক্ষিত আছে`) rather than disabling inputs or showing a modal error.
3. **200-Question Exam Smoothness (Budget Android Optimization):**
   - Never mount 200 full `<QuestionPlayer>` DOM nodes simultaneously. Render the active question (or small window) and prefetch batches of **25 questions** in the background.
   - Apply `content-visibility: auto` on long scrolling review/article lists (`tests/[id]/result`, `articles/[topicId]`) and avoid expensive `backdrop-blur` or heavy nested shadows inside repeated MCQ cards.
4. **Zero-FOIT Bangla Font Loading:**
   - Load `Inter`, `Noto Sans Bengali`, and `JetBrains Mono` via `next/font/google` with `display: 'swap'` so Bangla text renders immediately on slow connections without invisible text (`FOIT`) or font-swap jumps.
5. **Lazy-Loaded Heavy Views & Explicit Media Aspect Ratios:**
   - Code-split non-critical heavy UI (admin rich-text editor, zoom/pan page image reviewer, Recharts/SVG progress graphs) with `next/dynamic` + matching skeleton fallbacks.
   - Always declare explicit `width`/`height` or `aspect-[...]` containers on question figures and scanned paper images.
