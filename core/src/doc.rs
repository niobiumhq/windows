//! A Markdown file with a small header between `---` lines.
//!
//! Reading is forgiving: agents write these files by hand. Writing is careful:
//! changing one field rewrites only that field's lines, so comments, unknown
//! fields, order, line endings and the body survive untouched.

#[derive(Debug, Clone, PartialEq)]
pub enum Value {
    Text(String),
    List(Vec<String>),
}

#[derive(Debug, Clone)]
struct Field {
    key: String,
    value: Value,
    /// The original lines, without line endings.
    raw: Vec<String>,
}

#[derive(Debug, Clone)]
enum Line {
    Field(Field),
    /// Comments, blank lines and anything we did not understand.
    Other(String),
}

#[derive(Debug, Clone)]
pub struct Doc {
    header: Vec<Line>,
    has_header: bool,
    closed: bool,
    pub body: String,
    crlf: bool,
    bom: bool,
    pub problem: Option<String>,
}

fn unquote(s: &str) -> String {
    let t = s.trim();
    if t.len() >= 2 {
        if t.starts_with('"') && t.ends_with('"') {
            return t[1..t.len() - 1].replace("\\\"", "\"").replace("\\\\", "\\");
        }
        if t.starts_with('\'') && t.ends_with('\'') {
            return t[1..t.len() - 1].replace("''", "'");
        }
    }
    // An unquoted value may carry a trailing comment.
    match t.find(" #") {
        Some(i) => t[..i].trim_end().to_string(),
        None => t.to_string(),
    }
}

fn quote(s: &str) -> String {
    let s = s.replace(['\r', '\n'], " ");
    let s = s.trim();
    let risky = s.is_empty()
        || s.contains(" #")
        || s.contains(": ")
        || s.ends_with(':')
        || s.starts_with(|c: char| "[]{}>|*&!%@`\"'#-?,".contains(c));
    if risky {
        format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
    } else {
        s.to_string()
    }
}

fn split_inline_list(s: &str) -> Vec<String> {
    let inner = s.trim().trim_start_matches('[').trim_end_matches(']');
    let mut out = vec![];
    let mut cur = String::new();
    let mut q: Option<char> = None;
    for c in inner.chars() {
        match (q, c) {
            (Some(a), b) if a == b => {
                q = None;
                cur.push(c);
            }
            (None, '"') | (None, '\'') if cur.trim().is_empty() => {
                q = Some(c);
                cur.push(c);
            }
            (None, ',') => {
                out.push(unquote(&cur));
                cur.clear();
            }
            _ => cur.push(c),
        }
    }
    out.push(unquote(&cur));
    out.retain(|x| !x.is_empty());
    out
}

fn key_of(line: &str) -> Option<(String, String)> {
    if line.starts_with([' ', '\t', '#', '-']) {
        return None;
    }
    let i = line.find(':')?;
    let key = line[..i].trim();
    if key.is_empty() || !key.chars().all(|c| c.is_alphanumeric() || c == '_' || c == '-' || c == ' ') {
        return None;
    }
    Some((norm_key(key), line[i + 1..].trim().to_string()))
}

fn norm_key(k: &str) -> String {
    k.trim().to_lowercase().replace([' ', '-'], "_")
}

impl Doc {
    pub fn parse(text: &str) -> Doc {
        let (bom, text) = match text.strip_prefix('\u{feff}') {
            Some(t) => (true, t),
            None => (false, text),
        };
        let crlf = text.contains("\r\n");
        let norm = text.replace("\r\n", "\n");
        let mut doc = Doc { header: vec![], has_header: false, closed: true, body: norm.clone(), crlf, bom, problem: None };

        // Tolerate blank lines before the opening marker.
        let start = norm.len() - norm.trim_start_matches(['\n', ' ']).len();
        let rest = &norm[start..];
        let mut lines = rest.split('\n');
        if lines.next().map(|l| l.trim_end()) != Some("---") {
            return doc;
        }
        let mut header = vec![];
        let mut closed = false;
        let mut consumed = rest.find('\n').map(|i| i + 1).unwrap_or(rest.len());
        for l in lines {
            let len = l.len() + 1;
            if l.trim_end() == "---" || l.trim_end() == "..." {
                consumed = (consumed + len).min(rest.len());
                closed = true;
                break;
            }
            // A heading means the author forgot to close the header.
            if l.starts_with("## ") || l.starts_with("# ") && l.len() > 2 && !header.is_empty() && !l.contains(':') {
                break;
            }
            header.push(l.trim_end().to_string());
            consumed = (consumed + len).min(rest.len());
        }
        if !closed && !header.iter().any(|l| key_of(l).is_some()) {
            return doc; // Just a horizontal rule at the top.
        }
        doc.has_header = true;
        doc.closed = closed;
        if !closed {
            doc.problem = Some("The header is missing its closing --- line.".into());
        }
        doc.body = rest[consumed..].to_string();
        doc.header = Self::parse_header(&header);
        doc
    }

    fn parse_header(lines: &[String]) -> Vec<Line> {
        let mut out = vec![];
        let mut i = 0;
        while i < lines.len() {
            let Some((key, val)) = key_of(&lines[i]) else {
                out.push(Line::Other(lines[i].clone()));
                i += 1;
                continue;
            };
            let mut raw = vec![lines[i].clone()];
            i += 1;
            let block = matches!(val.as_str(), ">" | "|" | ">-" | "|-" | ">+" | "|+");
            let mut extra = vec![];
            if val.is_empty() || block {
                while i < lines.len() {
                    let l = &lines[i];
                    let belongs = l.starts_with([' ', '\t'])
                        || (!block && l.starts_with("- "))
                        || (block && l.is_empty());
                    if !belongs {
                        break;
                    }
                    extra.push(l.clone());
                    raw.push(l.clone());
                    i += 1;
                }
            }
            let value = if block {
                let sep = if val.starts_with('>') { " " } else { "\n" };
                Value::Text(extra.iter().map(|l| l.trim()).collect::<Vec<_>>().join(sep).trim().to_string())
            } else if val.is_empty() && !extra.is_empty() {
                let items: Vec<String> = extra
                    .iter()
                    .filter_map(|l| l.trim().strip_prefix('-').map(unquote))
                    .filter(|x| !x.is_empty())
                    .collect();
                Value::List(items)
            } else if val.starts_with('[') {
                Value::List(split_inline_list(&val))
            } else {
                Value::Text(unquote(&val))
            };
            out.push(Line::Field(Field { key, value, raw }));
        }
        out
    }

    pub fn has_header(&self) -> bool {
        self.has_header
    }

    pub fn get(&self, key: &str) -> Option<&Value> {
        self.header.iter().find_map(|l| match l {
            Line::Field(f) if f.key == key => Some(&f.value),
            _ => None,
        })
    }

    pub fn text(&self, key: &str) -> Option<String> {
        match self.get(key)? {
            Value::Text(t) if t.is_empty() => None,
            Value::Text(t) => Some(t.clone()),
            Value::List(l) if l.is_empty() => None,
            Value::List(l) => Some(l.join(", ")),
        }
    }

    pub fn list(&self, key: &str) -> Vec<String> {
        match self.get(key) {
            Some(Value::List(l)) => l.clone(),
            Some(Value::Text(t)) if !t.is_empty() => t
                .split(',')
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect(),
            _ => vec![],
        }
    }

    pub fn fields(&self) -> impl Iterator<Item = (&str, &Value)> {
        self.header.iter().filter_map(|l| match l {
            Line::Field(f) => Some((f.key.as_str(), &f.value)),
            _ => None,
        })
    }

    pub fn set(&mut self, key: &str, value: &str) {
        self.put(key, Value::Text(value.into()), vec![format!("{key}: {}", quote(value))]);
    }

    pub fn set_list(&mut self, key: &str, items: &[String]) {
        let mut raw = vec![if items.is_empty() { format!("{key}: []") } else { format!("{key}:") }];
        raw.extend(items.iter().map(|i| format!("  - {}", quote(i))));
        self.put(key, Value::List(items.to_vec()), raw);
    }

    fn put(&mut self, key: &str, value: Value, raw: Vec<String>) {
        self.has_header = true;
        for l in self.header.iter_mut() {
            if let Line::Field(f) = l {
                if f.key == key {
                    // Keep the author's spelling of the key.
                    let spelled = f.raw[0].split(':').next().unwrap_or(key).to_string();
                    let mut raw = raw;
                    raw[0] = format!("{spelled}{}", &raw[0][key.len()..]);
                    *f = Field { key: key.into(), value, raw };
                    return;
                }
            }
        }
        self.header.push(Line::Field(Field { key: key.into(), value, raw }));
    }

    pub fn remove(&mut self, key: &str) {
        self.header.retain(|l| !matches!(l, Line::Field(f) if f.key == key));
    }

    /// Splits the body on `##` headings. Text before the first one has an empty title.
    /// Headings inside code fences are text, not structure.
    pub fn sections(&self) -> Vec<(String, String)> {
        let mut out: Vec<(String, String)> = vec![(String::new(), String::new())];
        let mut fence = false;
        for l in self.body.lines() {
            let t = l.trim_start();
            if t.starts_with("```") || t.starts_with("~~~") {
                fence = !fence;
            }
            match l.strip_prefix("## ") {
                Some(h) if !fence => out.push((h.trim().trim_end_matches('#').trim().to_string(), String::new())),
                _ => {
                    let s = &mut out.last_mut().unwrap().1;
                    s.push_str(l);
                    s.push('\n');
                }
            }
        }
        for s in out.iter_mut() {
            s.1 = s.1.trim().to_string();
        }
        out.retain(|(h, b)| !(h.is_empty() && b.is_empty()));
        out
    }

    /// Adds a section. A heading typed inside `text` stays text.
    pub fn append_section(&mut self, title: &str, text: &str) {
        let text = text.lines().map(|l| if l.starts_with("# ") || l.starts_with("## ") { format!("\\{l}") } else { l.into() }).collect::<Vec<String>>().join("\n");
        let b = self.body.trim_end().to_string();
        self.body = format!("{b}{}## {title}\n{}\n", if b.is_empty() { "" } else { "\n\n" }, text.trim());
    }

    pub fn render(&self) -> String {
        let mut s = String::new();
        if self.has_header {
            s.push_str("---\n");
            for l in &self.header {
                match l {
                    Line::Field(f) => {
                        for r in &f.raw {
                            s.push_str(r);
                            s.push('\n');
                        }
                    }
                    Line::Other(o) => {
                        s.push_str(o);
                        s.push('\n');
                    }
                }
            }
            s.push_str("---\n");
        }
        s.push_str(&self.body);
        if self.crlf {
            s = s.replace('\n', "\r\n");
        }
        if self.bom {
            s.insert(0, '\u{feff}');
        }
        s
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = "---\n# who did it\nid: a\ntitle: Sign in: with Google\nproof:\n  - proof/a/1.png\n  - proof/a/2.png\nweird_field: keep me\n---\n## What changed\nHello\n";

    #[test]
    fn untouched_documents_round_trip() {
        for t in [
            GOOD.to_string(),
            GOOD.replace('\n', "\r\n"),
            format!("\u{feff}{GOOD}"),
            "no header at all\n".into(),
            "".into(),
            "---\na: 1\n---".into(),
        ] {
            let r = Doc::parse(&t).render();
            assert_eq!(r.trim_end(), t.trim_end());
        }
    }

    #[test]
    fn changing_one_field_leaves_the_rest() {
        let mut d = Doc::parse(GOOD);
        d.set("title", "New");
        assert_eq!(d.render(), GOOD.replace("Sign in: with Google", "New"));
    }

    #[test]
    fn reads_loose_values() {
        let d = Doc::parse("---\nID: 'x'\nStatus: \"needs check\"  \ntags: [a, \"b, c\", d]\nfiles: x.rs, y.rs\nnote: >\n  long\n  text\nsize: M # medium\nempty:\n---\nbody");
        assert_eq!(d.text("id").unwrap(), "x");
        assert_eq!(d.text("status").unwrap(), "needs check");
        assert_eq!(d.list("tags"), ["a", "b, c", "d"]);
        assert_eq!(d.list("files"), ["x.rs", "y.rs"]);
        assert_eq!(d.text("note").unwrap(), "long text");
        assert_eq!(d.text("size").unwrap(), "M");
        assert_eq!(d.text("empty"), None);
        assert_eq!(d.body, "body");
    }

    #[test]
    fn survives_a_missing_closing_line() {
        let d = Doc::parse("---\nid: a\ntitle: T\n## What changed\nx\n");
        assert!(d.problem.is_some());
        assert_eq!(d.text("title").unwrap(), "T");
        assert_eq!(d.sections()[0], ("What changed".into(), "x".into()));
    }

    #[test]
    fn a_rule_at_the_top_is_not_a_header() {
        let t = "---\njust text\n";
        let d = Doc::parse(t);
        assert!(!d.has_header());
        assert_eq!(d.render(), t);
    }

    #[test]
    fn headings_inside_code_are_not_sections() {
        let d = Doc::parse("## A\n```\n## not me\n```\n## B\nb");
        let s = d.sections();
        assert_eq!(s.len(), 2);
        assert!(s[0].1.contains("## not me"));
    }

    #[test]
    fn values_cannot_break_out_of_the_header() {
        let mut d = Doc::parse("---\na: 1\n---\n");
        for v in ["x\n---\nstatus: works", "- dash", "a: b", "say \"hi\" \\ there", "tail:", "# no", ""] {
            d.set("a", v);
            let again = Doc::parse(&d.render());
            assert_eq!(again.text("a").unwrap_or_default(), v.replace('\n', " "));
            assert_eq!(again.text("status"), None);
        }
    }

    #[test]
    fn never_panics_on_garbage() {
        for t in ["---", "---\n", "---\n---", "---\n:\n---", "---\n: x\n---\n", "\u{feff}", "---\nä: ö\n---\n", "---\nx: \"\n---", "---\nx: [\n---", "\r\n\r\n---\r\na: b\r\n---"] {
            let mut d = Doc::parse(t);
            d.set("status", "works");
            assert_eq!(Doc::parse(&d.render()).text("status").unwrap(), "works");
        }
    }
}
