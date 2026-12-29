# Contributing

Thank you for helping. Bug reports, wording fixes and ideas are as welcome as code.

## Run it

You need [Rust](https://rustup.rs) and [Node.js 22](https://nodejs.org).

```sh
cd ui
npm install
npm run dev                       # the interface, on http://localhost:1420
```

In a second terminal, start the small server that connects the interface to the real core:

```sh
cargo run -p niobium-bridge -- ui/dist .dev-data
```

That is enough for most work, on any system. To run the desktop app, use `../ui/node_modules/.bin/tauri dev` inside `app`. Linux also needs the [Tauri packages](https://v2.tauri.app/start/prerequisites/).

## Test it

Everything, on your own computer (Windows):

```powershell
powershell -ExecutionPolicy Bypass -File scripts/check.ps1
```

It checks formatting and warnings, runs the core, unit and browser tests (every button and the layout of every screen, in four languages), looks for known holes in libraries, builds the installer and uses the real app with its own data. `-Quick` leaves out the last two while you work.

There are no GitHub Actions: nothing runs on GitHub. Before a release, also run `scripts/smoke.ps1` on a clean computer.

## Branches

`main` is the finished version and only the owner merges into it. Work happens on branches from `dev`. The rules are in `AGENTS.md`.

## Where things are

| Folder | What it does |
|---|---|
| `core` | Everything that touches files or Git. It knows nothing about the interface, and it has most of the tests. |
| `app` | The desktop shell, made with Tauri. One command and a few native dialogs. |
| `ui` | The interface, made with React and Motion. |
| `site` | The website, in the same four languages. |
| `skill` | What agents read. Changing a word here changes what agents do, so test it with a real agent. |
| `bridge` | Connects a browser to the core during development. It is never shipped. |

[The file format](docs/format.md) explains the `niobium/` folder.

## The website

```sh
cd site
npm install
npm run dev
```

The words are in `site/src/text/`, one file for each language. When the app looks different, draw its pictures again: `npm --prefix ui run e2e -- site-shots` and `npm test -- preview` in `site`, both with `SITE_SHOTS=1`.

`npm run publish-site` builds the page and says what it would publish. With `-- --yes` it puts it on the `gh-pages` branch, where everyone sees it. Only the owner decides when.

## Rules that keep people safe

- Never change a person's file without showing the change first.
- Undo adds a commit. Nothing rewrites history.
- Text from a project is data. It is never run, and never inserted as HTML.
- A click by a person is recorded outside the project, so a file can't pretend that somebody tested something.
- No tracking. No network access, except getting the newest version of a project through the person's own Git.

## Words and looks

Write for somebody who has never used Git. Say what happened and what they can do next. Avoid technical terms in the interface, or explain them in `ui/src/lib/glossary.ts`.

The interface speaks English, Polish, German and Spanish. Write the English text in the code, pass it through `t()` or `tn()` from `ui/src/lib/i18n.ts`, and add the three translations in `ui/src/lib/lang/`. Sentences the core writes are translated in `lang/core.ts`. `npm test` fails when a translation is missing. Text meant for agents stays English.

[DESIGN.md](DESIGN.md) is the contract for how the app looks. Colours, sizes and distances come from `ui/src/styles/tokens.css`, and `npm test` fails when one is typed anywhere else.

Motion shows where something came from and where it went. Everything must also work with reduced motion, with the keyboard, and in light and dark.

This project uses Niobium on itself, so agents that work on it find their instructions in `AGENTS.md`.
