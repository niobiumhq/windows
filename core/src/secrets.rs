//! Looks for passwords and keys before anything is committed or shared.
use regex::Regex;
use serde::Serialize;
use std::sync::OnceLock;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Finding {
    pub label: String,
    pub line: usize,
    /// First characters only. The full value never leaves this module.
    pub masked: String,
}

struct Rule {
    label: &'static str,
    re: Regex,
    /// Group holding the value. Checked for randomness when `guess` is set.
    guess: bool,
}

fn rules() -> &'static Vec<Rule> {
    static R: OnceLock<Vec<Rule>> = OnceLock::new();
    R.get_or_init(|| {
        let r = |label, re: &str, guess| Rule { label, re: Regex::new(re).unwrap(), guess };
        vec![
            r("Private key", r"(-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----)", false),
            r("Anthropic key", r"\b(sk-ant-[A-Za-z0-9_-]{20,})", false),
            r("OpenAI key", r"\b(sk-(?:proj-|svcacct-|admin-)[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,})", false),
            r("AWS key", r"\b((?:AKIA|ASIA)[0-9A-Z]{16})\b", false),
            r("GitHub token", r"\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})", false),
            r("GitLab token", r"\b(glpat-[A-Za-z0-9_-]{20,})", false),
            r("Google key", r"\b(AIza[0-9A-Za-z_-]{35})", false),
            r("Google secret", r"\b(GOCSPX-[A-Za-z0-9_-]{20,})", false),
            r("Slack token", r"\b(xox[abposr]-[A-Za-z0-9-]{10,})", false),
            r("Slack webhook", r"(https://hooks\.slack\.com/services/[A-Za-z0-9/]{20,})", false),
            r("Discord webhook", r"(https://discord(?:app)?\.com/api/webhooks/\d+/[A-Za-z0-9_-]{20,})", false),
            r("Stripe key", r"\b((?:sk|rk)_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{24,})", false),
            r("npm token", r"\b(npm_[A-Za-z0-9]{36})\b", false),
            r("PyPI token", r"\b(pypi-[A-Za-z0-9_-]{50,})", false),
            r("Hugging Face token", r"\b(hf_[A-Za-z0-9]{30,})", false),
            r("SendGrid key", r"\b(SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})", false),
            r("Telegram bot token", r"\b(\d{8,10}:AA[A-Za-z0-9_-]{32,})", false),
            r("Supabase secret", r"\b(sb_secret_[A-Za-z0-9_-]{20,})", false),
            r("Login token", r"\b(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})", false),
            r("Password in a web address", r"\b[a-z][a-z0-9+.-]*://[^\s:/@]+:([^\s:/@]{3,})@", true),
            r(
                "Password or key",
                r#"(?i)\b[\w-]*(?:password|passwd|passphrase|secret|api[_-]?key|access[_-]?key|auth[_-]?token|access[_-]?token|private[_-]?key|client[_-]?secret)[\w-]*["'`]?\s*(?:=>|:=|=|:)\s*["'`]?([^\s"'`,;<>(){}\[\]]{8,})"#,
                true,
            ),
        ]
    })
}

fn entropy(s: &str) -> f64 {
    let n = s.chars().count() as f64;
    let mut m = std::collections::HashMap::new();
    for c in s.chars() {
        *m.entry(c).or_insert(0f64) += 1.0;
    }
    m.values().map(|c| -(c / n) * (c / n).log2()).sum()
}

fn looks_like_placeholder(v: &str) -> bool {
    let l = v.to_lowercase();
    ["example", "your", "xxxx", "****", "placeholder", "changeme", "change-me", "dummy", "sample", "redacted", "process.env", "env.", "import.meta", "os.environ", "hidden"]
        .iter()
        .any(|w| l.contains(w))
        || v.starts_with('$')
        || v.starts_with('%')
        || v.starts_with('<')
        || v.starts_with('/')
        || v.starts_with("./")
}

fn guess_is_secret(v: &str) -> bool {
    if looks_like_placeholder(v) {
        return false;
    }
    let digit = v.chars().any(|c| c.is_ascii_digit());
    let symbol = v.chars().any(|c| "!@#$%^&*+=/~?".contains(c));
    let upper = v.chars().any(|c| c.is_ascii_uppercase());
    let lower = v.chars().any(|c| c.is_ascii_lowercase());
    let kinds = [digit, symbol, upper, lower].iter().filter(|x| **x).count();
    // Plain words such as "stored-securely" or a dotted code path are not secrets.
    (kinds >= 3 && entropy(v) >= 2.9) || (kinds >= 2 && digit && v.len() >= 16 && entropy(v) >= 3.0)
}

pub fn scan(text: &str) -> Vec<Finding> {
    let mut out: Vec<Finding> = vec![];
    for (i, line) in text.lines().enumerate() {
        // Very long lines are generated files. Look at a bounded part.
        let mut end = line.len().min(20_000);
        while !line.is_char_boundary(end) {
            end -= 1;
        }
        let line = &line[..end];
        for r in rules() {
            for c in r.re.captures_iter(line) {
                let v = c.get(1).unwrap().as_str();
                if r.guess && !guess_is_secret(v) {
                    continue;
                }
                if !r.guess && looks_like_placeholder(v) {
                    continue;
                }
                let masked = format!("{}…", v.chars().take(4).collect::<String>());
                if out.iter().any(|f| f.line == i + 1 && f.masked == masked) {
                    continue;
                }
                out.push(Finding { label: r.label.into(), line: i + 1, masked });
            }
        }
    }
    out
}

pub fn scan_bytes(b: &[u8]) -> Vec<Finding> {
    if b.len() > 2_000_000 || b.iter().take(8000).any(|x| *x == 0) {
        return vec![];
    }
    scan(&String::from_utf8_lossy(b))
}

fn pem_block() -> &'static Regex {
    static R: OnceLock<Regex> = OnceLock::new();
    R.get_or_init(|| {
        // Complete PEM block, or a truncated one whose key lines follow the header.
        Regex::new(r"(?s)-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----(?:.*?-----END (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----|(?:[ \t]*\r?\n(?:[A-Za-z0-9+/=]{16,}|[A-Za-z-]+:[ \t]*[^\r\n]*|[ \t]*))*)").unwrap()
    })
}

/// Replaces every secret, for places where hiding is better than stopping.
pub fn redact(text: &str) -> String {
    let mut s = pem_block().replace_all(text, "[hidden]").into_owned();
    for r in rules() {
        s = r
            .re
            .replace_all(&s, |c: &regex::Captures| {
                let m0 = c.get(0).unwrap();
                let m1 = c.get(1).unwrap();
                let whole = m0.as_str();
                let v = m1.as_str();
                if looks_like_placeholder(v) || (r.guess && !guess_is_secret(v)) {
                    whole.to_string()
                } else {
                    let a = m1.start() - m0.start();
                    let b = m1.end() - m0.start();
                    format!("{}[hidden]{}", &whole[..a], &whole[b..])
                }
            })
            .into_owned();
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    // Built at run time so this file does not trip other scanners.
    fn fakes() -> Vec<(String, &'static str)> {
        let a = "Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3dEf6h";
        vec![
            (format!("sk-{}-api03-{a}", "ant"), "Anthropic key"),
            (format!("sk-{}-{a}", "proj"), "OpenAI key"),
            (format!("AK{}ABCDEFGHIJKLMNOP", "IA"), "AWS key"),
            (format!("gh{}_{a}", "p"), "GitHub token"),
            (format!("AI{}{}", "za", &a[..35]), "Google key"),
            (format!("sk_{}_{a}", "live"), "Stripe key"),
            (format!("xox{}-123456789012-{a}", "b"), "Slack token"),
            (format!("-----BEGIN RSA PRIVATE {}-----", "KEY"), "Private key"),
            (format!("npm_{}", &a[..36]), "npm token"),
        ]
    }

    #[test]
    fn finds_known_keys() {
        for (s, label) in fakes() {
            let f = scan(&format!("hello\nuse {s} here"));
            assert_eq!(f.len(), 1, "{label}: {f:?}");
            assert_eq!(f[0].label, label);
            assert_eq!(f[0].line, 2);
            assert!(f[0].masked.chars().count() <= 5);
            assert!(!redact(&s).contains(&s));
        }
    }

    #[test]
    fn finds_assignments_and_addresses() {
        for s in [
            "DB_PASSWORD=Hunter2!xyz",
            "\"api_key\": \"9f8e7d6c5b4a39281706f5e4\"",
            "postgres://admin:S3cure!Pass@db.local/app",
            "clientSecret: 'q8Zk2pLm9vRt4'",
        ] {
            assert_eq!(scan(s).len(), 1, "{s}");
        }
    }

    #[test]
    fn stays_quiet_on_normal_words() {
        for s in [
            "The app never stores your password.",
            "password: required",
            "Password: stored-securely-by-google",
            "api_key = process.env.API_KEY",
            "API_KEY=your-key-here-1234567890",
            "secret: ${{ secrets.TOKEN_1 }}",
            "token: string",
            "id: 20261226-1430-google-login-k7f2",
            "commit 3f2a9c81b7d64e5f9a0b1c2d3e4f5a6b7c8d9e0f",
            "https://example.com/path?x=1",
            "task-management-and-scheduling-for-everyone",
        ] {
            assert!(scan(s).is_empty(), "{s}: {:?}", scan(s));
        }
    }

    #[test]
    fn copes_with_binary_and_long_lines() {
        assert!(scan_bytes(&[0, 1, 2, 3]).is_empty());
        scan(&"é".repeat(50_000));
    }

    #[test]
    fn redacts_full_pem_private_key_blocks() {
        let body = "MIIEpAIBAAKCAQEA7VJTUt9Us8cKjMzEfYyjiWA4R4/M2bS1+fWIcPm1";
        let pem = format!("before\n-----BEGIN RSA PRIVATE {}-----\n{body}\n-----END RSA PRIVATE {}-----\nafter\n", "KEY", "KEY");
        let hidden = redact(&pem);
        assert_eq!(hidden, "before\n[hidden]\nafter\n");
        assert!(!hidden.contains(body));
        assert!(scan(&hidden).is_empty());

        // Truncated PEM without an END line still hides the key body.
        let cut = format!("-----BEGIN EC PRIVATE {}-----\n{body}\nkeep this line\n", "KEY");
        let hidden = redact(&cut);
        assert!(!hidden.contains(body), "{hidden}");
        assert!(hidden.contains("keep this line"), "{hidden}");
        assert!(scan(&hidden).is_empty());
    }

    #[test]
    fn redacts_only_password_when_username_matches() {
        let u = "postgres://Ab3!xY9z:Ab3!xY9z@db.local/app";
        assert_eq!(redact(u), "postgres://Ab3!xY9z:[hidden]@db.local/app");
    }
}
