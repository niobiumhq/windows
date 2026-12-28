use serde::Serialize;

/// Every error the human can meet, already written for a human.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Error {
    /// Stable machine name, used by the UI to choose a layout.
    pub code: String,
    /// One plain sentence.
    pub message: String,
    /// Optional extra lines, such as file names.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub details: Vec<String>,
}

pub type Result<T> = std::result::Result<T, Error>;

impl Error {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        Error { code: code.into(), message: message.into(), details: vec![] }
    }
    pub fn with(mut self, details: Vec<String>) -> Self {
        self.details = details;
        self
    }
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "{}", self.message)?;
        for d in &self.details {
            write!(f, "\n- {d}")?;
        }
        Ok(())
    }
}
impl std::error::Error for Error {}

impl From<std::io::Error> for Error {
    fn from(e: std::io::Error) -> Self {
        let message = match e.kind() {
            std::io::ErrorKind::PermissionDenied => {
                "Windows didn't allow access to a file. It may be open in another program.".into()
            }
            std::io::ErrorKind::NotFound => "A file I expected is no longer there.".into(),
            _ => format!("A file could not be read or written ({e})."),
        };
        Error::new("io", message)
    }
}
impl From<git2::Error> for Error {
    fn from(e: git2::Error) -> Self {
        Error::new("git", format!("The project's history answered with a problem: {}", e.message()))
    }
}
