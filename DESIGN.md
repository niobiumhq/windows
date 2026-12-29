# Design contract

Niobium is a calm place to check, undo and understand AI agents' work. This file is binding for every screen and component. If a design needs something this file doesn't allow, change this file first, in the same commit, and say why.

`ui/src/lib/design.test.ts` enforces the measurable parts: colours, spacing, radii and type sizes.

## 1. Genre: Quiet × Atmosphere

**Quiet** is the base. Space, type and alignment do the work. A screen has one main task, and one element that is clearly the most important.

**Atmosphere** is the depth behind it, and it always means something:

| Material | Where | What it says |
|---|---|---|
| **Aura**, one soft light at the top of the window | behind the whole app | whose turn it is: blue when something waits for you, green when nothing does, a dim red when a red line was crossed |
| **Haze**, a picture's own colours thrown on the wall behind it | behind screenshots | this is evidence from your project |
| **Glass** | only things that float over content: menus, the answer dock, Find, dialogs | you can put this away |
| **Night** | Go back in time and the build film, in both themes | you have left the present |

| **Spark**, a green light that falls from your tick onto the project line | only after "Works" | your answer is now part of the project |

Nothing else glows. Shadows belong to things that really float: glass, and a screenshot in front of its haze.

## 2. Anchor: Apple HIG on a 4 / 8 grid

Hierarchy, breathing room, optical alignment, legibility. All numbers come from these scales.

**Space** `--s-1` 4 · `--s-2` 8 · `--s-3` 12 · `--s-4` 16 · `--s-5` 24 · `--s-6` 32 · `--s-7` 48 · `--s-8` 64 · `--s-9` 96

Every other length is a multiple of 4. The only exceptions are 1px hairlines and 2px strokes. Inside a group use 4 to 12, between groups 16 to 32, between sections 48 or more.

**Radius** `--r-1` 4 · `--r-2` 8 · `--r-3` 12 · `--r-4` 16 · `--r-5` 20 · `--r-full` for switches, counts and dots only. Nested corners share a centre: outer radius = inner radius + padding.

**Size** On a television or a 4K screen without Windows scaling the whole app is drawn larger, up to twice, so it can be read from further away. Settings can fix the size. The measures on this page stay as they are.

**Controls** 28 small · 36 normal · 44 big (one main action per screen). An icon-only button is never smaller than 28 × 28.

**Widths** reading 720 · lists 880 · stage 1280, or 1520 in a window of at least 1920 by 1000. The sidebar is 232, or 64 when the window is narrower than 1040.

## 3. Colour

Dark first. The dark values are the design, the light theme is derived from it. All colours are OKLCH tokens in `ui/src/styles/tokens.css`. No other file may contain a colour.

- **Levels, not shadows.** `--bg` → `--level-1` → `--level-2` → `--level-3`, each one step lighter, separated by a `--line` hairline.
- **Ink.** `--ink` for what you read, `--ink-2` for what supports it, `--ink-3` for labels. Aim for APCA Lc 90 / 75 / 60. WCAG AA is the hard floor and is tested on every screen.
- **One accent**, niobium's own ice blue. It means *your turn*: main actions, things that wait for you, focus, where you are.
- **Meaning only:**

| Token | Means | Never used for |
|---|---|---|
| `--accent` | your turn | decoration |
| `--ok` | you said it works | "success" in general |
| `--stale` | trust this less than before: tested, then changed; claimed by a file; not sent | warnings in general |
| `--red` | a red line, or something that didn't work | counts, ordinary deletion |

A colour never carries meaning alone. A word or a shape always says the same thing.

## 4. Type

One family, Inter Variable with optical sizes. Three weights: 400 reads, 500 labels, 600 leads. Code and paths use the system's monospace.

| Token | Size / line | For |
|---|---|---|
| `--t-1` | 12 / 16 | hints on keys, axis labels |
| `--t-2` | 13 / 20 | labels, meta |
| `--t-3` | 15 / 24 | text |
| `--t-4` | 17 / 28 | leading paragraph, row titles that lead |
| `--t-5` | 20 / 28 | section titles, answers |
| `--t-6` | 28 / 36 | screen titles |
| `--t-7` | 40 / 48 | the one thing on a page |
| `--t-8` | 96 / 96 | the day, in Go back in time |

Numbers, dates and the time axis always use `tabular-nums`. Sentence case everywhere. No text in capitals.

## 5. Icons and signs

**Logo** Memory Steps: three rising bars on a squircle, black and white only. Inside the app the dark theme gets the dark tile and the light theme the light one (`ui/public/icon.svg`, `icon-light.svg`). Windows icons (taskbar, tray, installer) have one version, the dark tile (`app/icons/`).

Lucide only, stroke 1.75, at 16 or 20. An icon next to text aligns with the middle of the first line. Status is never an icon from the set: it is a **sign** (`Mark`), one small family where the shape says what it is and the fill says how far it got. No emoji.

## 6. Structure

- **Sidebar**: the six places (Home, Plan, History, Memory, Files, Share), then the tools (Find, Write a thought, Go back in time, Settings). Everything else is one step inside a place, and Find reaches all of it.
- **Home** answers three questions in two seconds: what to check, what to decide, what comes next. All three always show their number or name on top of **the desk**. One of them is open below, big enough to be dealt with there. Under it runs **the line**. A red line that was crossed is the only thing allowed above the desk.
- **The line** is the whole project from left to right. Bars that rise are changes, taller when bigger. Diamonds are decisions. Bars that hang below are ideas that failed or were undone. After *Now* comes what is planned.
- **A page** opens over everything, grows out of what was clicked and shrinks back into it.

## 7. Signature moments

- **Works.** The desk's edge turns green, a tick draws itself, and a spark falls onto the line, where the change becomes part of the project. The answer is saved at the click, not after the animation.
- **Doesn't work.** No red, no alarm. The steps slide aside for one question: what went wrong?
- **Red lines** are drawn as what they are: a thin red line under each rule. When one is crossed, the sign shows a stroke through that line, next to the rule in the person's own words and two calm answers.
- **Tested, then changed.** A green dot, a line, and an amber dot after it. Amber appears nowhere else as loudly.
- **Go back in time.** Days stand behind each other. Going back, today passes you and yesterday comes closer.
- **Build film.** One crystal, one light. Ice blue is what was built, white is what was decided, grey is what fell off.

## 8. Motion

Springs only, from `ui/src/lib/motion.ts`. Motion shows where something came from or went. It is never a wait.

- High-frequency navigation (switching tabs in the sidebar, opening Find with `Ctrl+K`, reading detail sections) responds immediately with no decorative entrance or stagger delay.
- Something done often (press, hover, toggle) answers within 120 ms; hover transitions apply only on fine-pointer devices (`@media (hover: hover) and (pointer: fine)`).
- Things that move settle within about 300 ms, with crisp scales (starting at `0.88` to `0.94`, never from `0.2`) and at most a hint of bounce (`<= 0.16`).
- Only the *Now* dot moves by itself, slowly.
- Reduced motion turns all of it off, and nothing may depend on it.

## 9. States

Every interactive element has hover, active, focus-visible and disabled. Focus is a 2px accent ring with a 2px gap.

- **Empty** says what will appear here and what to do, in one sentence.
- **Loading** shows nothing for 300 ms, then a thin line and what is being read. No skeletons, no spinners.
- **Errors** say what happened and what the person can do. No codes, no blame.

Voice: everyday words, short sentences, sentence case. "Works", not "Approve".

## 10. The website

`site/` wears the same tokens, type, springs and voice as the app. It follows the system's light or dark and has no switch of its own. What it adds:

- **Two larger headline sizes**, because a page is read from further away than a tool. They live at the top of `site/src/styles.css`.
- **Metal.** Niobium takes on colour without dye, through a thin layer of its own oxide. The keys of the agents wear those tones: bronze, blue, gold, green. They are named `--m-…` in `site/src/styles.css`, belong to physical things only, and never to text or states.
- **The memory you can take out.** Press another agent and the work goes on. Pull the memory out and the same agent knows nothing. It is the one toy on the page, and it says what the product is for. The page notes that the replies are written in advance.
- **The desk at the top is real.** A visitor checks, decides and copies a prompt with the app's own answers, instead of watching a film about it.
- **Scrolling** moves two things: the window at the top stands up as you come to it, and the days walk back in the night material. Each day stands still for a while, so the picture is clear most of the way.
- **By itself, everything plays once and rests**: the agents in the headline, two turns on the console, and each small scene when it is first seen. Sections don't fade in.
- **Icons carry meaning.** Lucide for things and actions, the agents' own signs next to their names, and four panes for the Windows version. The signs are in one colour, so that they read as names and not as advertising.
- **Windows is drawn like Windows**: caption buttons, a taskbar, a notification with the text the app really sends.
- **No made-up people, numbers or quotes**, and no claim that the app can't back up. Pictures of the app are drawn from the app by `ui/e2e/site-shots.spec.ts`.
- **Effects are our own.** Libraries like React Bits are fine for ideas, but their licence limits resale, so their code stays out of this repository.
- The page is complete without scripts, and asks no other server for anything.

## 11. Never

- Purple, pink or indigo gradients, or any gradient that isn't one of the materials above.
- Grids of KPI tiles, or a card around everything.
- Heavy shadows, thick borders, a border and a shadow on the same thing that doesn't float.
- Emoji as icons, a second icon set, decorative colour.
- A colour, size or radius typed into a component.

The build film is drawn on a canvas and can't read tokens, so `ui/src/lib/film.ts` holds its own copy of the night palette.
