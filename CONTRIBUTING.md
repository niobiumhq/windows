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

```sh
cargo test -p niobium-core        # files, installer, undo, secrets
cd ui
npm test                          # small functions
npm run build && npm run e2e      # every feature in a browser, with accessibility checks
```

The browser tests need the bridge (`cargo build --release -p niobium-bridge`) and Chromium (`npx playwright install chromium`).

GitHub checks every pull request, and only pull requests:

- **Code and libraries:** `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo audit`, `npm audit`.
- **Core and interface:** the core tests, the unit tests and the browser tests. These press every button and look for broken layout on every screen, in all four languages and several window sizes.
- **Windows app and installer:** builds the installer, installs it, uses the installed app (`ui/e2e-app`) and uninstalls it.

A change to the notes or the documents alone is not checked.

## Where things are

| Folder | What it does |
|---|---|
| `core` | Everything that touches files or Git. It knows nothing about the interface, and it has most of the tests. |
| `app` | The desktop shell, made with Tauri. One command and a few native dialogs. |
| `ui` | The interface, made with React and Motion. |
| `skill` | What agents read. Changing a word here changes what agents do, so test it with a real agent. |
| `bridge` | Connects a browser to the core during development. It is never shipped. |

[The file format](docs/format.md) explains the `niobium/` folder.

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
