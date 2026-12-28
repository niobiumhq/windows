//! Text for other AI chats and agents, and the data behind the build film.
use crate::entry::{Entry, Kind};
use crate::error::{Error, Result};
use crate::project::{App, Snapshot};
use crate::secrets;
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Deserialize)]
#[serde(default)]
pub struct Parts {
    pub done: bool,
    pub decisions: bool,
    pub rules: bool,
    pub attempts: bool,
    pub next: bool,
}
impl Default for Parts {
    fn default() -> Self {
        Parts { done: true, decisions: true, rules: true, attempts: true, next: true }
    }
}

fn guard(text: String, snap: &Snapshot) -> Result<String> {
    let f = secrets::scan(&text);
    if f.is_empty() {
        return Ok(text);
    }
    let mut places: Vec<String> = snap.entries.iter().filter(|e| !e.secrets.is_empty()).map(|e| e.title.clone()).collect();
    places.dedup();
    Err(Error::new("secret", format!("This text would contain a password or key ({}). Hide it first, then share.", f[0].masked)).with(places))
}

fn approved(snap: &Snapshot) -> Result<()> {
    if snap.approved {
        return Ok(());
    }
    Err(Error::new("not-approved", "Look at this project's rules and approve them first."))
}

fn sentence(s: &str) -> String {
    let t = s.trim().trim_end_matches('.');
    format!("{t}.")
}

fn first_sentence(s: &str) -> String {
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    match s.find(". ") {
        Some(i) => s[..=i].to_string(),
        None => s,
    }
}

fn norm_lang(lang: &str) -> &'static str {
    match lang.trim().to_ascii_lowercase().split('-').next().unwrap_or("") {
        "pl" => "pl",
        "de" => "de",
        "es" => "es",
        _ => "en",
    }
}

fn names<'a>(it: impl Iterator<Item = &'a Entry>, max: usize, lang: &str) -> String {
    let v: Vec<&str> = it.map(|e| e.title.as_str()).collect();
    let more = v.len().saturating_sub(max);
    let mut s = v.iter().take(max).copied().collect::<Vec<_>>().join(", ");
    if more > 0 {
        let tail = match norm_lang(lang) {
            "pl" => format!(" i jeszcze {more}"),
            "de" => format!(" und {more} weitere"),
            "es" => format!(" y {more} más"),
            _ => format!(", and {more} more"),
        };
        s.push_str(&tail);
    }
    s
}

/// The task an agent should do next: the one named in STATE.md, else the first in the plan.
pub fn next_task(snap: &Snapshot) -> Option<&Entry> {
    let todo = |e: &&Entry| e.kind == Kind::Task && e.status == "todo";
    // Something the human sent back always goes first.
    let first = snap.entries.iter().filter(todo).min_by(|a, b| a.order.cmp(&b.order).then_with(|| a.created.cmp(&b.created)));
    if first.is_some_and(|t| t.section(&["what went wrong"]).is_some()) {
        return first;
    }
    snap.entries.iter().filter(todo).find(|e| !snap.state.next.is_empty() && e.id == snap.state.next).or(first)
}

pub fn passport(snap: &Snapshot, p: &Parts, lang: &str) -> Result<String> {
    approved(snap)?;
    let l = norm_lang(lang);
    let (h_project, h_now, h_working, h_check, h_decided, h_rules, h_tried, h_next) = match l {
        "pl" => ("Projekt", "Teraz", "Działa", "Do sprawdzenia", "Decyzje", "Czerwone linie", "Próbowane, nie zadziałało", "Następne"),
        "de" => ("Projekt", "Aktuell", "Funktioniert", "Zu prüfen", "Entschieden", "Rote Linien", "Versucht, hat nicht geklappt", "Als Nächstes"),
        "es" => ("Proyecto", "Ahora", "Funciona", "Pendiente de revisar", "Decidido", "Líneas rojas", "Probado, no funcionó", "Siguiente"),
        _ => ("Project", "Now", "Working", "Needs check", "Decided", "Red lines", "Tried, didn't work", "Next"),
    };
    let e = &snap.entries;
    let changes = |s: &'static str| e.iter().filter(move |e| e.kind == Kind::Change && e.status == s);
    let mut out = vec![if snap.state.about.is_empty() { format!("{h_project}: {}.", snap.name) } else { format!("{h_project}: {}, {}", snap.name, sentence(&snap.state.about)) }];
    if let Some(s) = snap.state.sections.iter().find(|s| s.title.eq_ignore_ascii_case("where we are")) {
        out.push(format!("{h_now}: {}", s.body.split_whitespace().collect::<Vec<_>>().join(" ")));
    }
    if p.done {
        let ok = names(changes("works").filter(|e| !e.claimed), 12, l);
        if !ok.is_empty() {
            out.push(format!("{h_working}: {ok}."));
        }
        let wait = names(changes("needs-check"), 8, l);
        if !wait.is_empty() {
            out.push(format!("{h_check}: {wait}."));
        }
    }
    if p.decisions {
        let d: Vec<String> = e
            .iter()
            .filter(|e| e.kind == Kind::Decision && e.status == "decided")
            .take(12)
            .map(|d| {
                let choice = d.fields.get("choice").cloned().unwrap_or_default();
                let why = d.section(&["why this one", "why", "why it matters"]).map(first_sentence).unwrap_or_default();
                match (choice.is_empty(), why.is_empty()) {
                    (true, _) => format!("- {}", d.title),
                    (false, true) => format!("- {} {choice}", d.title),
                    (false, false) => format!("- {} {}. {why}", d.title, choice.trim_end_matches('.')),
                }
            })
            .collect();
        if !d.is_empty() {
            out.push(format!("{h_decided}:\n{}", d.join("\n")));
        }
    }
    if p.rules && !snap.rules.is_empty() {
        out.push(format!("{h_rules}:\n{}", snap.rules.iter().map(|r| format!("- {}", r.text)).collect::<Vec<_>>().join("\n")));
    }
    if p.attempts {
        let a: Vec<String> = e
            .iter()
            .filter(|e| e.kind == Kind::Attempt)
            .take(8)
            .map(|a| match a.section(&["why it failed"]) {
                Some(w) => format!("- {}: {}", a.title, first_sentence(w)),
                None => format!("- {}", a.title),
            })
            .collect();
        if !a.is_empty() {
            out.push(format!("{h_tried}:\n{}", a.join("\n")));
        }
    }
    if p.next {
        if let Some(t) = next_task(snap) {
            out.push(format!("{h_next}: {}", sentence(&t.title)));
        }
    }
    guard(out.join("\n\n"), snap)
}

/// Lean start prompt for a local agent that already reads `niobium/` via the skill.
pub fn start_prompt(snap: &Snapshot, id: &str, lang: &str) -> Result<String> {
    approved(snap)?;
    let t = snap.entries.iter().find(|e| e.id == id && e.kind == Kind::Task).ok_or_else(|| Error::new("gone", "This task no longer exists."))?;
    let l = norm_lang(lang);
    let mut out = vec![match l {
        "pl" => format!("Kontynuuj projekt, korzystając ze skilla niobium-context. Następne zadanie: „{}” ({}).", t.title, t.path),
        "de" => format!("Mach im Projekt mit dem Skill niobium-context weiter. Nächste Aufgabe: „{}“ ({}).", t.title, t.path),
        "es" => format!("Continúa el proyecto usando el skill niobium-context. Siguiente tarea: «{}» ({}).", t.title, t.path),
        _ => format!("Continue the project using the niobium-context skill. Next task: \"{}\" ({}).", t.title, t.path),
    }];
    if let Some(wrong) = t.section(&["what went wrong"]) {
        let clean = wrong.trim();
        if !clean.is_empty() {
            out.push(match l {
                "pl" => format!("Uwaga z poprzedniej próby:\n{clean}"),
                "de" => format!("Hinweis vom letzten Versuch:\n{clean}"),
                "es" => format!("Nota del intento anterior:\n{clean}"),
                _ => format!("Note from the previous try:\n{clean}"),
            });
        }
    }
    guard(out.join("\n\n"), snap)
}

/// Lean prompt right after the human clicks "Doesn't work" and explains what failed.
pub fn failed_prompt(snap: &Snapshot, id: &str, reason: &str, instead: &str, attempt_id: &str, lang: &str) -> Result<String> {
    approved(snap)?;
    let e = snap.entries.iter().find(|e| e.id == id).ok_or_else(|| Error::new("gone", "This entry no longer exists."))?;
    let l = norm_lang(lang);
    let reason = reason.trim();
    let instead = instead.trim();
    let attempt = attempt_id.trim();
    let mut out = vec![match l {
        "pl" => format!("Zmiana „{}” ({}) nie działa. Użyj skilla niobium-context i popraw to.", e.title, e.path),
        "de" => format!("Die Änderung „{}“ ({}) funktioniert nicht. Nutze den Skill niobium-context und behebe es.", e.title, e.path),
        "es" => format!("El cambio «{}» ({}) no funciona. Usa el skill niobium-context y arréglalo.", e.title, e.path),
        _ => format!("The change \"{}\" ({}) doesn't work. Use the niobium-context skill and fix it.", e.title, e.path),
    }];
    if !reason.is_empty() {
        out.push(match l {
            "pl" => format!("Co nie działa: {reason}"),
            "de" => format!("Was nicht klappt: {reason}"),
            "es" => format!("Qué falla: {reason}"),
            _ => format!("What went wrong: {reason}"),
        });
    }
    if !instead.is_empty() {
        out.push(match l {
            "pl" => format!("Spróbuj zamiast tego: {instead}"),
            "de" => format!("Probier stattdessen: {instead}"),
            "es" => format!("Prueba en su lugar: {instead}"),
            _ => format!("Try instead: {instead}"),
        });
    }
    if !attempt.is_empty() {
        out.push(match l {
            "pl" => format!("Szczegóły próby: niobium/attempts/{attempt}.md"),
            "de" => format!("Details zum Versuch: niobium/attempts/{attempt}.md"),
            "es" => format!("Detalles del intento: niobium/attempts/{attempt}.md"),
            _ => format!("Recorded attempt: niobium/attempts/{attempt}.md"),
        });
    }
    guard(out.join("\n\n"), snap)
}

/// Ready-made requests for an agent, localized to the app language.
pub fn helper_prompt(kind: &str, detail: &str, lang: &str) -> Result<String> {
    let l = norm_lang(lang);
    Ok(match (kind, l) {
        ("first", "pl") => "Użyj skilla niobium-context. Ten projekt właśnie zaczął z niego korzystać.\n\n1. Przeczytaj projekt i opisz go w niobium/STATE.md prostymi słowami, dla osoby nietechnicznej.\n2. Zapisz 3 do 5 najważniejszych decyzji, które widzisz w kodzie, z uzasadnieniem jeśli da się je ustalić.\n3. Zaproponuj 3 do 5 kolejnych zadań w niobium/roadmap/.\n\nNie zmieniaj jeszcze kodu. Zrób commit tylko z tymi notatkami i podsumuj w trzech zdaniach, na czym stoimy.".into(),
        ("first", "de") => "Nutze den Skill niobium-context. Dieses Projekt nutzt ihn ab sofort.\n\n1. Lies das Projekt und beschreibe es in niobium/STATE.md in einfachen Worten.\n2. Halte die 3 bis 5 wichtigsten Entscheidungen aus dem Code fest, samt Grund falls erkennbar.\n3. Schlag 3 bis 5 nächste Aufgaben in niobium/roadmap/ vor.\n\nÄndere noch keinen Code. Committe nur diese Notizen und fasse in drei Sätzen zusammen, wo wir stehen.".into(),
        ("first", "es") => "Usa el skill niobium-context. Este proyecto acaba de empezar a usarlo.\n\n1. Lee el proyecto y descríbelo en niobium/STATE.md con palabras sencillas.\n2. Anota las 3 a 5 decisiones más importantes que veas en el código, con su motivo si se puede deducir.\n3. Propón de 3 a 5 próximas tareas en niobium/roadmap/.\n\nNo cambies código todavía. Haz commit solo con estas notas y dime en tres frases dónde estamos.".into(),
        ("first", _) => "Use the niobium-context skill. This project just started using it.\n\n1. Read the project. Describe it in niobium/STATE.md in plain words, for someone who doesn't code.\n2. Record the three to five most important decisions you can recognise in the code, with the reason if you can find it. Say so when you are guessing.\n3. Propose three to five next tasks in niobium/roadmap/.\n\nDon't change any code yet. Commit only these notes, then tell me in three sentences where we are.".into(),

        ("missing", "pl") => format!("Część pracy w tym projekcie nie ma wpisów Niobium. Użyj skilla niobium-context i dodaj po jednym wpisie zmiany dla tych commitów (status needs-check, z krokami do sprawdzenia):\n\n{detail}\n\nNie zmieniaj starych commitów. Zapisz nowe wpisy w jednym commicie z liniami Niobium-ID."),
        ("missing", "de") => format!("Ein Teil der Arbeit in diesem Projekt hat keine Niobium-Einträge. Nutze den Skill niobium-context und schreibe je einen Änderungseintrag (Status needs-check, mit Prüfschritten) für diese Commits:\n\n{detail}\n\nÄndere alte Commits nicht. Speichere die neuen Einträge in einem Commit mit passenden Niobium-ID-Zeilen."),
        ("missing", "es") => format!("Parte del trabajo de este proyecto no tiene entradas en Niobium. Usa el skill niobium-context y escribe una entrada de cambio (estado needs-check, con pasos para comprobarlo) para cada uno de estos commits:\n\n{detail}\n\nNo cambies los commits antiguos. Guarda las entradas nuevas en un commit con sus líneas Niobium-ID."),
        ("missing", _) => format!("Some work in this project has no Niobium entry. Use the niobium-context skill and write one change entry for each of these commits, in plain words, with steps I can follow to check it. Use status needs-check.\n\n{detail}\n\nDon't change the old commits. Save the new entries in a new commit, with one Niobium-ID line for each entry."),

        ("explain", "pl") => format!("Dodaj sekcję \"## In plain words\" w pliku {detail}. Wyjaśnij w 2-3 prostych zdaniach dla osoby nietechnicznej, co to oznacza. Nie zmieniaj nic innego w tym pliku."),
        ("explain", "de") => format!("Füge einen Abschnitt \"## In plain words\" in {detail} hinzu. Erkläre in 2 bis 3 kurzen Sätzen ohne Fachsprache, was das bedeutet. Ändere sonst nichts an der Datei."),
        ("explain", "es") => format!("Añade una sección \"## In plain words\" a {detail}. Explica en 2 o 3 frases sencillas qué significa para alguien que no programa. No cambies nada más en el archivo."),
        ("explain", _) => format!("Add a section \"## In plain words\" to {detail}. Explain in two or three short sentences what this means for someone who doesn't code. Use an everyday comparison if it helps. Don't change anything else in the file."),

        ("conflict", "pl") => format!("Chcę cofnąć zmianę {detail}, ale nowsza praca na niej bazuje.\n\nUsuń jej efekt ręcznie, zachowując nowsze zmiany. Nie przepisuj historii. Użyj skilla niobium-context i zapisz to jako nową zmianę z krokami do sprawdzenia."),
        ("conflict", "de") => format!("Ich möchte diese Änderung rückgängig machen, aber neuere Arbeit baut darauf auf: {detail}\n\nEntferne ihre Wirkung von Hand und behalte die neuere Arbeit. Schreibe den Verlauf nicht um. Nutze den Skill niobium-context und dokumentiere es als neue Änderung mit Prüfschritten."),
        ("conflict", "es") => format!("Quiero deshacer este cambio, pero hay trabajo posterior que depende de él: {detail}\n\nQuita su efecto a mano conservando el trabajo posterior. No reescribas el historial. Usa el skill niobium-context y regístralo como un cambio nuevo con pasos para comprobarlo."),
        ("conflict", _) => format!("I want to undo this change, but newer work builds on it: {detail}\n\nPlease remove its effect by hand and keep the newer work. Don't rewrite history. Use the niobium-context skill and log it as a new change with steps to check it."),

        ("leak", "pl") => format!("W historii projektu zapisano hasło lub klucz: {detail}\n\nPomóż mi krok po kroku wymienić go na nowy w docelowej usłudze i przenieść nowy klucz do pliku poza historią Git. Nigdy nie wypisuj samego klucza."),
        ("leak", "de") => format!("Im Projektverlauf wurde ein Passwort oder Schlüssel gespeichert: {detail}\n\nHilf mir Schritt für Schritt, ihn beim Dienst zu ersetzen und den neuen Wert in eine Datei außerhalb von Git zu legen. Gib den Schlüssel selbst niemals aus."),
        ("leak", "es") => format!("Se guardó una contraseña o clave en el historial del proyecto: {detail}\n\nAyúdame paso a paso a cambiarla por una nueva en su servicio y a mover la nueva a un archivo fuera de Git. Nunca imprimas la clave."),
        ("leak", _) => format!("A password or key was saved in this project's history: {detail}\n\nHelp me replace it with a new one at the service it belongs to, step by step. Then move the new one to a file that is not part of the history. Never print the key itself."),

        ("sync", "pl") => format!("Niobium nie mogło pobrać najnowszej wersji projektu: {detail}\n\nZaktualizuj tę gałąź bez utraty lokalnej pracy ani notatek w niobium/."),
        ("sync", "de") => format!("Niobium konnte die neueste Version dieses Projekts nicht laden: {detail}\n\nBitte bring diesen Zweig auf den aktuellen Stand, ohne lokale Arbeit oder Notizen in niobium/ zu verlieren."),
        ("sync", "es") => format!("Niobium no pudo traer la última versión de este proyecto: {detail}\n\nActualiza esta rama sin perder trabajo local ni las notas en niobium/."),
        ("sync", _) => format!("Niobium could not get the newest version of this project: {detail}\n\nPlease bring this branch up to date without losing any local work, including the notes in niobium/."),

        _ => return Err(Error::new("unknown", "I don't know that request.")),
    })
}

#[derive(Debug, Clone, Serialize)]
pub struct Beat {
    pub id: String,
    pub kind: Kind,
    pub title: String,
    pub status: String,
    pub size: String,
    #[serde(rename = "type")]
    pub kind_of_work: String,
    pub agent: String,
    pub at: String,
    pub task: String,
}

pub fn film(snap: &Snapshot) -> Result<Vec<Beat>> {
    approved(snap)?;
    let mut v: Vec<Beat> = snap
        .entries
        .iter()
        .filter(|e| matches!(e.kind, Kind::Change | Kind::Decision | Kind::Attempt))
        .map(|e| Beat {
            id: e.id.clone(),
            kind: e.kind,
            title: e.title.clone(),
            status: e.status.clone(),
            size: e.size.clone(),
            kind_of_work: e.kind_of_work.clone(),
            agent: e.agent.clone(),
            at: e.created.clone(),
            task: e.task.clone(),
        })
        .collect();
    v.reverse();
    guard(v.iter().map(|b| b.title.as_str()).chain([snap.name.as_str(), snap.state.about.as_str()]).collect::<Vec<_>>().join("\n"), snap)?;
    Ok(v)
}

/// A first guess for "What is this project?", so the human only has to correct it.
pub fn guess_about(root: &Path) -> String {
    if let Ok(t) = std::fs::read_to_string(root.join("package.json")) {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&t) {
            if let Some(d) = v["description"].as_str().filter(|d| !d.trim().is_empty()) {
                return d.trim().to_string();
            }
        }
    }
    let Ok(t) = std::fs::read_to_string(root.join("README.md")) else { return String::new() };
    let line = t.lines().map(str::trim).find(|l| l.len() > 12 && !l.starts_with(['#', '!', '[', '<', '-', '|', '`', '=', '>']));
    let s = first_sentence(line.unwrap_or(""));
    if s.chars().count() > 140 {
        s.chars().take(138).collect::<String>() + "…"
    } else {
        s
    }
}

impl App {
    pub fn passport(&self, root: &Path, p: &Parts, lang: &str) -> Result<String> {
        passport(&self.snapshot(root)?, p, lang)
    }
}
