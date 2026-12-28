//! "Bean Garden": a small real app with a real history, for the browser tests.
//! It was the sample project inside the app until that was removed. Only the
//! development bridge has it, so it is not part of what people install.
use chrono::{Duration, Local, NaiveDateTime, TimeZone};
use git2::{IndexAddOption, Repository, RepositoryInitOptions, Signature, Time};
use niobium_core::doc::Doc;
use niobium_core::error::Result;
use niobium_core::fsx;
use niobium_core::installer;
use niobium_core::project::App;
use niobium_core::trust::Verdict;
use std::path::{Path, PathBuf};

const FILES: [(&str, &str); 4] = [
    ("index.html", include_str!("../assets/sample/index.html")),
    ("style.css", include_str!("../assets/sample/style.css")),
    ("storage.js", include_str!("../assets/sample/storage.js")),
    ("app.js", include_str!("../assets/sample/app.js")),
];
const WEEKLY: &[u8] = include_bytes!("../assets/sample/weekly.png");
/// What the app looked like after each earlier step.
const PLANTS: &[u8] = include_bytes!("../assets/sample/plants.webp");
const STREAK: &[u8] = include_bytes!("../assets/sample/streak.webp");
const CONFETTI: &[u8] = include_bytes!("../assets/sample/confetti.webp");
const WARM: &[u8] = include_bytes!("../assets/sample/warm.webp");
const NIGHT: &[u8] = include_bytes!("../assets/sample/night.png");

/// Keeps only the marked regions whose feature is switched on.
fn stage(text: &str, on: &[&str]) -> String {
    let mut out = String::new();
    let mut skip = false;
    for l in text.lines() {
        let t = l.trim_start();
        let mark = ["<!--@", "/*@", "//@"].iter().find_map(|p| t.strip_prefix(p));
        match mark {
            Some(m) if m.starts_with('/') => skip = false,
            Some(m) => {
                let name: String = m.chars().take_while(|c| c.is_alphanumeric()).collect();
                skip = !on.contains(&name.as_str());
            }
            None if !skip => {
                out.push_str(l);
                out.push('\n');
            }
            None => {}
        }
    }
    out
}

struct Builder<'a> {
    root: &'a Path,
    repo: Repository,
}

impl Builder<'_> {
    fn id(&self, at: NaiveDateTime, s: &str, tail: &str) -> String {
        format!("{}-{s}-{tail}", at.format("%Y%m%d-%H%M"))
    }
    fn write(&self, p: &str, t: &str) -> Result<()> {
        fsx::write_atomic(&self.root.join(p), t.as_bytes())
    }
    fn code(&self, on: &[&str]) -> Result<()> {
        for (n, t) in FILES {
            self.write(n, &stage(t, on))?;
        }
        Ok(())
    }
    fn entry(&self, folder: &str, id: &str, head: &[(&str, &str)], body: &str) -> Result<()> {
        let mut d = Doc::parse("");
        d.set("niobium", "1");
        d.set("id", id);
        for (k, v) in head {
            if *k == "proof" || *k == "files" {
                d.set_list(k, &v.split(',').map(String::from).collect::<Vec<_>>());
            } else {
                d.set(k, v);
            }
        }
        d.body = format!("{}\n", body.trim());
        self.write(&format!("niobium/{folder}/{id}.md"), &d.render())
    }
    /// Saves a picture next to a change and returns its path.
    fn picture(&self, id: &str, name: &str, bytes: &[u8]) -> Result<String> {
        let p = format!("niobium/proof/{id}/{name}");
        fsx::write_atomic(&self.root.join(&p), bytes)?;
        Ok(p)
    }
    fn commit(&self, at: NaiveDateTime, who: &str, msg: &str) -> Result<String> {
        let mut ix = self.repo.index()?;
        ix.add_all(["*"], IndexAddOption::DEFAULT, None)?;
        ix.update_all(["*"], None)?;
        ix.write()?;
        let tree = self.repo.find_tree(ix.write_tree()?)?;
        let t = Local.from_local_datetime(&at).earliest().unwrap_or_else(Local::now);
        let s = Signature::new(who, "sample@niobium.local", &Time::new(t.timestamp(), t.offset().local_minus_utc() / 60))?;
        let head = self.repo.head().ok().and_then(|h| h.peel_to_commit().ok());
        let parents: Vec<_> = head.iter().collect();
        Ok(self.repo.commit(Some("HEAD"), &s, &s, msg, &tree, &parents)?.to_string())
    }
}

/// Builds the project inside the data folder and returns its folder.
pub fn create(app: &App) -> Result<PathBuf> {
    let base = app.data.join("fixtures");
    let mut root = base.join("Bean Garden");
    let mut n = 2;
    while root.exists() {
        root = base.join(format!("Bean Garden {n}"));
        n += 1;
    }
    std::fs::create_dir_all(&root)?;
    let mut o = RepositoryInitOptions::new();
    o.initial_head("main")?;
    let repo = Repository::init_opts(&root, &o)?;
    let b = Builder { root: &root, repo };
    let now = Local::now().naive_local();
    // Day offsets keep the story recent whenever the sample is opened.
    let at = |days: i64, h: u32, m: u32| (now.date() - Duration::days(days)).and_hms_opt(h, m, 0).unwrap();

    // --- before Niobium
    b.code(&[])?;
    b.write("README.md", "# Bean Garden\n\nA habit tracker where every habit is a plant. Open `index.html` in a browser.\n")?;
    let first = b.commit(at(12, 10, 5), "Me", "First version")?;

    let opts = installer::Options {
        name: "Bean Garden".into(),
        about: "a habit tracker where every habit is a plant".into(),
        rules: vec!["Everything must work without the internet.".into(), "Don't add libraries without asking me.".into(), "Ask before changing how habits are saved in `storage.js`.".into()],
        ..Default::default()
    };
    let plan = installer::plan(&root, &opts)?;
    installer::install(&app.data, &root, &opts, &plan.fingerprint)?;
    b.commit(at(12, 10, 20), "Me", "Start using Niobium\n\nNiobium-App: setup")?;

    let mut works: Vec<(String, String)> = vec![];
    let log = |id: &str| format!("Niobium-ID: {id}");

    // --- decision: storage
    let d1 = b.id(at(11, 9, 10), "where-to-keep-habits", "s4kd");
    b.entry("decisions", &d1, &[("title", "Where should your habits be stored?"), ("status", "decided"), ("choice", "On this computer"), ("decided_by", "human"), ("agent", "claude-code"), ("files", "storage.js")],
        "## Why it matters\nHabits are personal. Moving them later is hard once people rely on the app.\n\n## Options\n### On this computer\nGood: private, and it works without the internet.\nBad: your garden doesn't follow you to your phone.\n### In the cloud\nGood: the same garden on every device.\nBad: needs accounts, and a monthly cost.\n\n## Why this one\nThe app should open instantly and never ask for a password.\n\n## In plain words\nThe app writes your habits into a small notebook inside your browser. Nobody else can read it, but it also stays on this one computer.")?;
    b.commit(at(11, 9, 12), "Claude Code", &format!("Decide where habits live\n\n{}", log(&d1)))?;

    // --- plants
    let t1 = b.id(at(12, 10, 30), "plants-that-grow", "p7wa");
    b.entry(
        "roadmap",
        &t1,
        &[("title", "Plants that grow with each habit"), ("size", "M"), ("type", "ui"), ("status", "done"), ("order", "10"), ("agent", "claude-code")],
        "## Done when\nEach habit shows a plant that gets taller every time you keep it.",
    )?;
    let c1 = b.id(at(10, 14, 30), "growing-plants", "k7f2");
    b.code(&["plants"])?;
    let pic = b.picture(&c1, "plants.webp", PLANTS)?;
    b.entry("changes", &c1, &[("title", "Every habit is now a growing plant"), ("task", &t1), ("agent", "claude-code"), ("size", "M"), ("type", "ui"), ("status", "works"), ("proof", &pic)],
        "## What changed\nEach habit shows a plant. It grows one leaf for every day you keep the habit, and flowers after six.\n\n## How to check\n1. Open `index.html`. You see three plants.\n2. Click \"Go for a walk\". A new leaf grows.\n\n## Why\nA growing plant feels better than a tick in a box.\n\n## In plain words\nThe app counts the days you kept a habit and draws one leaf for each. The drawing is made of simple shapes, so it loads instantly.")?;
    b.commit(at(10, 14, 32), "Claude Code", &format!("Draw a plant for each habit\n\n{}", log(&c1)))?;
    works.push((c1.clone(), t1.clone()));

    // --- failed idea
    let a1 = b.id(at(9, 11, 15), "sync-with-google-drive", "m2xe");
    b.entry("attempts", &a1, &[("title", "Sync the garden through Google Drive"), ("agent", "antigravity")],
        "## What was tried\nSaving the habits as a file in the user's own Google Drive, so no server is needed.\n\n## Why it failed\nGoogle asks for a review of the app before other people may use it. That takes weeks and needs a website with a privacy policy.\n\n## Try instead\nA button that saves the garden as a file, and another that opens it on the second computer.")?;
    b.commit(at(9, 11, 16), "Antigravity", &format!("Record the Google Drive attempt\n\n{}", log(&a1)))?;

    // --- streak
    let t2 = b.id(at(12, 10, 31), "count-days-in-a-row", "q9rt");
    b.entry(
        "roadmap",
        &t2,
        &[("title", "Count days in a row"), ("size", "S"), ("type", "logic"), ("status", "done"), ("order", "20"), ("agent", "codex")],
        "## Done when\nUnder each habit you see how many days in a row you kept it.",
    )?;
    let c2 = b.id(at(8, 16, 5), "days-in-a-row", "h3nv");
    b.code(&["plants", "streak"])?;
    let pic = b.picture(&c2, "streak.webp", STREAK)?;
    b.entry("changes", &c2, &[("title", "See how many days in a row"), ("task", &t2), ("agent", "codex"), ("size", "S"), ("type", "logic"), ("status", "works"), ("proof", &pic)],
        "## What changed\nUnder each habit you now see your streak, such as \"3 days in a row\".\n\n## How to check\n1. Open the app. \"Drink water\" shows 3 days in a row.\n2. Click it. The number goes up to 4.\n\n## Why\nPeople keep going when they don't want to break a streak.\n\n## In plain words\nThe app looks back from today and counts until it finds a day you missed.")?;
    b.commit(at(8, 16, 7), "Codex", &format!("Count days in a row\n\n{}", log(&c2)))?;
    works.push((c2, t2));

    // --- confetti, later undone
    let c3 = b.id(at(7, 18, 40), "confetti", "z8bc");
    let since = b.repo.head()?.peel_to_commit()?.id().to_string();
    b.code(&["plants", "streak", "confetti"])?;
    let pic = b.picture(&c3, "confetti.webp", CONFETTI)?;
    b.entry("changes", &c3, &[("title", "Confetti after every habit"), ("agent", "antigravity"), ("size", "S"), ("type", "ui"), ("status", "needs-check"), ("proof", &pic)],
        "## What changed\nConfetti falls when you complete a habit.\n\n## How to check\n1. Click any plant. Confetti falls down the screen.\n\n## In plain words\nA short celebration. It disappears by itself after a second and a half.")?;
    b.commit(at(7, 18, 42), "Antigravity", &format!("Celebrate with confetti\n\n{}", log(&c3)))?;

    // --- warm colours
    let t3 = b.id(at(12, 10, 32), "calmer-colours", "u5ye");
    b.entry(
        "roadmap",
        &t3,
        &[("title", "Calmer, warmer colours"), ("size", "S"), ("type", "ui"), ("status", "done"), ("order", "30"), ("agent", "claude-code")],
        "## Done when\nThe app feels like paper and leaves, not like an office tool.",
    )?;
    let c4 = b.id(at(5, 10, 0), "warm-colours", "w1jd");
    b.code(&["plants", "streak", "confetti", "warm"])?;
    let pic = b.picture(&c4, "warm.webp", WARM)?;
    b.entry("changes", &c4, &[("title", "Warm paper colours"), ("task", &t3), ("agent", "claude-code"), ("size", "S"), ("type", "ui"), ("status", "works"), ("proof", &pic)],
        "## What changed\nThe background is now a warm paper tone and the green is softer.\n\n## How to check\n1. Open the app. The background is cream, not white.\n\n## In plain words\nAll colours are defined in one place, so changing the mood later takes a minute.")?;
    b.commit(at(5, 10, 3), "Claude Code", &format!("Use warm paper colours\n\n{}", log(&c4)))?;
    works.push((c4, t3));

    // --- answered note
    let n0 = b.id(at(6, 20, 10), "white-hurts-in-the-evening", "e2gm");
    b.entry(
        "inbox",
        &n0,
        &[("title", "The white background hurts my eyes in the evening"), ("from", "human"), ("status", "handled"), ("answer", works.last().map_or("", |w| w.0.as_str()))],
        "The white background hurts my eyes in the evening",
    )?;

    // --- open decision
    let d2 = b.id(at(2, 12, 0), "evening-reminder", "r6lo");
    b.entry("decisions", &d2, &[("title", "Should the garden remind you in the evening?"), ("status", "open"), ("agent", "codex")],
        "## Why it matters\nReminders bring people back, but they are also the first thing people switch off.\n\n## Options\n### A quiet hint inside the app\nGood: never interrupts, and needs no permission.\nBad: you only see it when the app is open.\n### A notification at 8 pm\nGood: reaches you even when you forgot.\nBad: the browser asks for permission, and must stay open.\n\n## Recommendation\nStart with the quiet hint. A notification can be added later.\n\n## In plain words\nIt's the choice between a note on your fridge and an alarm clock.")?;

    // --- what's next
    for (h, tail, title, size, kind, order, body) in [
        (33, "b4tn", "Rename a habit", "S", "ui", "40", "## Done when\nYou can click a habit's name and change it. The plant keeps its leaves."),
        (34, "g8vs", "Save the garden to a file", "M", "logic", "50", "## Done when\nOne button saves all habits to a file, and another brings them back on a different computer."),
        (35, "y3ha", "A garden for the whole family", "L", "logic", "60", "## Done when\nEvery family member has their own row of plants."),
    ] {
        let id = b.id(at(12, 10, h), &niobium_core::entry::slug(title), tail);
        b.entry("roadmap", &id, &[("title", title), ("size", size), ("type", kind), ("status", "todo"), ("order", order)], body)?;
    }
    b.commit(at(2, 12, 2), "Codex", &format!("Ask about reminders and plan next steps\n\n{}", log(&d2)))?;

    // --- two changes waiting for the human
    let t4 = b.id(at(12, 10, 36), "dark-garden", "c9ek");
    b.entry(
        "roadmap",
        &t4,
        &[("title", "A dark garden for the evening"), ("size", "S"), ("type", "ui"), ("status", "needs-check"), ("order", "35"), ("agent", "antigravity")],
        "## Done when\nThe app turns dark together with Windows.",
    )?;
    let c5 = b.id(at(1, 21, 15), "night-garden", "n5pq");
    b.code(&["plants", "streak", "confetti", "warm", "night"])?;
    let p5 = format!("niobium/proof/{c5}/night.png");
    fsx::write_atomic(&root.join(&p5), NIGHT)?;
    b.entry("changes", &c5, &[("title", "The garden turns dark at night"), ("task", &t4), ("agent", "antigravity"), ("size", "S"), ("type", "ui"), ("status", "needs-check"), ("proof", &p5)],
        "## What changed\nWhen Windows uses dark mode, the garden does too.\n\n## How to check\n1. Switch Windows to dark mode in Settings, under Personalisation, Colours.\n2. Open the app. The background is deep green and the text is light.\n\n## Why\nYou wrote that the white background hurts in the evening.\n\n## In plain words\nThe app asks Windows \"is it dark right now?\" and picks one of two sets of colours.")?;
    b.commit(at(1, 21, 17), "Antigravity", &format!("Follow the dark mode of Windows\n\n{}", log(&c5)))?;

    let t5 = b.id(at(12, 10, 37), "see-the-whole-week", "f2ui");
    b.entry(
        "roadmap",
        &t5,
        &[("title", "See the whole week"), ("size", "M"), ("type", "ui"), ("status", "needs-check"), ("order", "38"), ("agent", "claude-code")],
        "## Done when\nA row of seven days shows how many habits you kept on each.",
    )?;
    let c6 = b.id(at(0, 0, 1).max(now - Duration::minutes(50)), "week-view", "v7ro");
    b.code(&["plants", "streak", "confetti", "warm", "night", "weekly"])?;
    let (p6, x6) = (format!("niobium/proof/{c6}/week.png"), format!("niobium/proof/{c6}/test-output.txt"));
    fsx::write_atomic(&root.join(&p6), WEEKLY)?;
    b.write(&x6, "week row\n  ok  shows seven days, today last\n  ok  counts each habit once per day\n  ok  updates right after a click\n\n3 passed\n")?;
    b.entry("changes", &c6, &[("title", "See your whole week at a glance"), ("task", &t5), ("agent", "claude-code"), ("size", "M"), ("type", "ui"), ("status", "needs-check"), ("proof", &format!("{p6},{x6}"))],
        "## What changed\nA row above your plants shows the last seven days and how many habits you kept on each.\n\n## How to check\n1. Open `index.html`. You see seven boxes, and today has a green border.\n2. Click a plant that isn't done yet. Today's number goes up by one.\n3. Click it again. The number goes back down.\n\n## Why\nOne missed day looks small when you see the whole week.\n\n## In plain words\nThe app already remembers which days you kept each habit. This only counts them in a new way, so nothing about your saved habits changes.")?;

    let mut s = Doc::parse("");
    for (k, v) in [
        ("niobium", "1"),
        ("project", "Bean Garden"),
        ("about", "a habit tracker where every habit is a plant"),
        ("updated", &now.format("%Y-%m-%d").to_string()),
        ("agent", "claude-code"),
        ("next", &b.id(at(12, 10, 33), "rename-a-habit", "b4tn")),
    ] {
        s.set(k, v);
    }
    s.body = "## Where we are\nThe garden works: plants grow, streaks count and the colours are calm. The week view and the dark garden are ready to be checked.\n\n## What is next\nRenaming a habit. It's small and people ask for it first.\n\n## Watch out\nHabits are saved only in this browser. Clearing the browser's data clears the garden.\n".into();
    b.write("niobium/STATE.md", &s.render())?;
    b.commit(now - Duration::minutes(48), "Claude Code", &format!("Show the last seven days\n\n{}", log(&c6)))?;

    // --- the human's side of the story
    app.approve(&root)?;
    let mut r = app.record(&root);
    r.since = Some(first);
    r.last_seen = Some((now - Duration::days(1)).format("%Y-%m-%dT%H:%M").to_string());
    for (c, t) in &works {
        r.verdicts.insert(c.clone(), Verdict { status: "works".into(), at: r.last_seen.clone().unwrap(), head: None, attempt: None });
        r.verdicts.insert(t.clone(), Verdict { status: "done".into(), at: r.last_seen.clone().unwrap(), ..Default::default() });
    }
    // Growing plants was tested before the streak and the week row changed the same files.
    if let Some(v) = r.verdicts.get_mut(&c1) {
        v.head = Some(since);
    }
    niobium_core::trust::save(&app.data, &root, &r)?;
    app.undo(&root, &c3, false)?;
    app.add_note(&root, "The “Plant it” button is hard to hit on my small laptop", "")?;
    Ok(root)
}
