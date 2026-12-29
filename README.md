<p align="center"><img src="app/icons/128x128@2x.png" width="96" alt=""></p>
<h1 align="center">Niobium</h1>
<p align="center">Project memory for AI agents</p>
<p align="center">Your AI agents forget. Your project shouldn't.</p>
<p align="center">
  <a href="https://niobiumhq.github.io/">Website</a> &middot;
  <a href="https://github.com/niobiumhq/windows/releases/tag/v0.1.0">Download v0.1.0</a> &middot;
  <a href="https://x.com/niobium_hq">X (@niobium_hq)</a> &middot;
  <a href="LICENSE">MIT License</a>
</p>

Niobium gives a project built with AI a memory that every agent shares, and gives you a calm place to check, undo and understand their work. You don't need to know Git or code.

Switch from Claude Code to Codex or Antigravity, type **continue**, and the next agent knows where the last one stopped.

https://github.com/user-attachments/assets/9f417469-5c13-4850-9c0b-d663f769123c

![Checking a change, answering "Works", making a decision, looking at the next step and walking back through the days](docs/images/demo.webp)

> **Early preview.** [Download Niobium 0.1.0 for Windows](https://github.com/niobiumhq/windows/releases/tag/v0.1.0). The installer is not code-signed yet, so Windows SmartScreen will warn you; [here is what to click and how to verify the file](docs/windows.md).

## How it works

1. **You set it up once.** The app adds a `niobium/` folder and a short instruction for agents. You see every line first.
2. **Agents write down what they did**: what changed, how to test it, why, and the same in plain words.
3. **You open the app** and see three things: what to check, what to decide, and what comes next.
4. **You answer.** Works, or Doesn't work and why. The next agent reads it before it starts.

Everything is plain Markdown inside your project. There is no account, no server and no tracking. The only time the app goes online is to check your own Git server for newer commits and pull them when you click "Get newest".

## What it can do

| | |
|---|---|
| **Check it** | Steps to try each change, with screenshots or test results as proof |
| **Explain me** | Every change in plain words, and technical terms explained where they appear |
| **Undo change** | Take back one change and keep the newer ones. You can bring it back again. |
| **Red lines** | Limits for agents, such as “never touch the login”. You hear about it when one is crossed. |
| **Decisions** | Agents ask when a choice is yours, with the good and bad sides of each option |
| **Idea graveyard** | What didn't work and why, so no agent tries it twice |
| **Thought inbox** | Write “this screen feels crowded” and the next agent picks it up |
| **Why is it like this?** | Pick a file and see the decisions and changes that shaped it |
| **History and plan** | What happened, and what comes next. The line on Home shows the whole project at a glance. |
| **Go back in time** | Walk back through your project day by day and see what it looked like then |
| **Tested, then changed** | Tells you when newer work touched something you already tested |
| **Model planner** | Suggests which of your AI tools fits a task, from your own notes about them |
| **Copy start prompt** | One click to brief any agent on the next task |
| **Project passport** | One page about the project for a person or an AI that has never seen it |
| **Build film** | A short video of how your project grew |

![Go back in time: one day of the project, what it looked like then, and older days standing behind it](docs/images/back-in-time.webp)

![The Files screen explains why style.css is the way it is](docs/images/why.webp)

![A build film draws every change as a crystal on a growing branch](docs/images/film.webp)

The app speaks English, Polish, German and Spanish. It follows the language of Windows, and you can choose another in Settings. Notes and the instructions for agents stay as they are written.

## Works with

Claude Code, Codex, Antigravity, Cursor, GitHub Copilot and Gemini CLI share the same setup, and other agents that read `AGENTS.md` find the same instructions there. Setup leaves the files you already have as they are and only adds a marked block, which you can remove at any time.

## Security and verification

- **100% local-first:** no account, no cloud server, no telemetry or analytics.
- **Only one network call:** checking your own Git remote for newer commits (and pulling only when you click **Get newest**).
- **Verify downloads:** compare `Get-FileHash .\Niobium_0.1.0_x64-setup.exe -Algorithm SHA256` against `SHA256SUMS.txt` on the [release page](https://github.com/niobiumhq/windows/releases).
- **Build provenance (SLSA):** releases tagged after `v0.1.0` are built on GitHub Actions with [Artifact Attestations](.github/workflows/release.yml) and can be verified with `gh attestation verify .\Niobium_<version>_x64-setup.exe --repo niobiumhq/windows`.
- **Vulnerability reports:** see [SECURITY.md](SECURITY.md).

## Build from source

Requires [Rust](https://rustup.rs/), [Node.js](https://nodejs.org/) (20+) and the standard Windows Tauri prerequisites (MSVC build tools and WebView2).

```powershell
git clone https://github.com/niobiumhq/windows.git
cd windows
npm --prefix ui ci
node scripts/third-party.mjs
Push-Location app; ..\ui\node_modules\.bin\tauri.cmd build; Pop-Location
```

The installer appears under `target\release\bundle\nsis\`.

## Good to know

- **If your project is public, its `niobium/` folder is public too.** Setup tells you, and offers to keep it private. The app also looks for passwords and keys before it shares or saves anything, but no check finds everything.
- **Undo needs Git.** Setup offers to start it for you. Without Git, everything else still works.
- **A project from somebody else stays locked** until you have read the instructions it would give your agents.
- **Agents can make mistakes in their notes too.** That is why only you can say that something works.

## Learn more

- [Website & interactive demo](https://niobiumhq.github.io/)
- [Install on Windows](docs/windows.md), including the “Windows protected your PC” message
- [The file format](docs/format.md)
- [Security policy](SECURITY.md)
- [Contribute](CONTRIBUTING.md)
- [What's new](CHANGELOG.md)
- [Updates on X (@niobium_hq)](https://x.com/niobium_hq)

[MIT licence](LICENSE). Niobium includes [work by other people](THIRD_PARTY.md). It isn't connected to Anthropic, OpenAI or Google.
