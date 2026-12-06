# Amplify brand

Status: **signed off by the founder on 2026-12-05.** Visual reference: `brand-sheet.html` in this folder. Earlier rounds, kept for the record: `directions.html` (round 1) and `cofounder.html` (round 2).

## Positioning

**Your marketing co-founder.** Arabic: **شريكك المؤسّس في التسويق**

A partner who knows the business, sets the plan, does the work, checks in daily and never publishes without a yes.

## Logo: Partners

Two overlapping circles: you (pomegranate) and your co-founder (teal). The overlap, in ink, is where the work happens.

| File | Use |
|---|---|
| `logo/mark.svg` | Light grounds |
| `logo/mark-on-dark.svg` | Dark grounds: lighter pomegranate and teal, white overlap |
| `logo/app-icon.svg` | App icon and favicon source: white tile with a hairline border |

Rules: half a circle's width of clear space; 16px minimum, no wordmark below 24px; never swap the circle colours, separate them or add a third. The mark is the co-founder's avatar in chat, WhatsApp and notifications.

Wordmark: "amplify" in lowercase, Alexandria 600, letter spacing minus 2%. Arabic: "أمبليفاي".

The web app's favicons, app icons and social preview in `apps/web/public` are generated from these files with `npm run brand-assets`. Change the sources here, then run it; a test checks the generated files.

## Colour roles

Light colours carry the product. Pomegranate and teal are accents.

| Token | Light | Dark | Role | Share of a screen |
|---|---|---|---|---|
| `ground` | `#ffffff` | `#160d11` | Cards, sidebar, marketing site page | about 55% |
| `surface` | `#f8f4f5` | `#21151a` | App background behind cards | about 25% |
| `blush` | `#fbeaee` | `#3a1d26` | Selected item, soft tags | about 8% |
| `ink` | `#22121a` | `#f5ecef` | Text, logo overlap | text |
| `muted` | `#6e5a62` | `#b9a4ac` | Secondary text | text |
| `line` | `#ede3e6` | `#3a2a31` | Borders | hairlines |
| `primary` (pomegranate) | `#b3183a` | `#f0567a` | The one main action per card, active nav text, brand moments | accent |
| `primary-deep` | `#8e0f2c` | `#ff7d9a` | Hover and pressed | accent |
| `on-primary` | `#ffffff` | `#160d11` | Text and icons on a pomegranate button | text |
| `accent` (teal) | `#1f8a84` | `#4fc2ba` | Live and progress marks, focus ring, icons | accent |
| `accent-strong` | `#17746f` | `#4fc2ba` | Teal text and tag text; approve button fill | accent |
| `accent-soft` | `#e3f3f1` | `#14302e` | Teal tags | soft fill |
| `on-accent` | `#ffffff` | `#160d11` | Text and icons on a teal button | text |
| `warning` | `#a86400` | `#f2b14c` | Awaiting approval, needs real data: icons and marks | status |
| `warning-strong` | `#965a00` | `#f2b14c` | Warning text and tag text | status |
| `warning-soft` | `#fdf1dc` | `#3a2c12` | Warning tags | soft fill |

Text contrast: every text colour meets WCAG AA (4.5 to 1) on the grounds it is used on, and a test in `packages/ui` checks it. The signed-off teal `#1f8a84` and amber `#a86400` are slightly too light for small text, so text uses the `-strong` versions; `accent` and `warning` stay for icons, marks and focus rings. In dark mode, text on pomegranate and teal buttons is dark, not white. (Added 2026-12-05 with task P0-05; the signed-off colours are unchanged.)

Rules: no large brand-colour fills (no red sidebars, banners or hero blocks); at most one pomegranate button per card; tags are soft fills with strong text; errors are never shown by red alone (ink outline, icon, a sentence that says how to fix it).

## Type

| Role | Family |
|---|---|
| Display and headings, Arabic and Latin | Alexandria 500 to 700 |
| Interface, Latin | Inter 400 to 600 |
| Interface, Arabic | IBM Plex Sans Arabic 400 to 600 |

Interface text inside anything marked Arabic (`lang="ar"`) uses IBM Plex Sans Arabic first, so Arabic digits and punctuation match the letters. The web app serves the fonts itself from the Fontsource packages (variable Alexandria and Inter), under the SIL Open Font License.

Logical CSS properties everywhere so every screen flips to right-to-left. A test in `tests/logical-css.test.ts` fails on physical left or right styling (`margin-left`, `ml-4`, `text-right` and so on) in the web app and the design system.

## UI style: Soft studio

White cards on warm grey, 16px corners, hairline borders, very soft shadows, generous spacing, one main action per card. The home screen is **Today**: last night's recap, decisions waiting, today's posts, one opportunity, the month's plan, and the co-founder chat line at the bottom. Reports, the disclosure PDF and the recap's in-app view use the denser **Briefing paper** layout from round 2.

The components (buttons, fields, dialogs, tabs, toasts, badges and the rest) live in `packages/ui` and are shown together, in both languages and both themes, at `/design` in the web app. Button rules: `primary` (pomegranate) at most once per card, `approve` (teal) for saying yes, `secondary` or `ghost` for everything else.

## Copy

Plain and warm, like a partner talking. Say what will happen ("Approve and schedule"). No em dashes or en dashes anywhere.
