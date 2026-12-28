//! Pictures and logs attached to a change.
use super::*;

impl App {
    pub fn attach_proof(&self, root: &Path, id: &str, name: &str, bytes: &[u8]) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        if bytes.len() > 25_000_000 {
            return Err(Error::new("large", "That file is larger than 25 MB. A smaller screenshot works better."));
        }
        let (e, text) = self.need(root, id)?;
        let (stem, ext) = name.rsplit_once('.').unwrap_or((name, ""));
        let ext = ext.to_lowercase();
        let (bytes, ext) = match ext.as_str() {
            "png" | "jpg" | "jpeg" | "webp" => {
                let img = image::load_from_memory(bytes).map_err(|_| Error::new("image", "This picture can't be read. Try a PNG or JPG."))?;
                if bytes.len() > 1_500_000 || img.width().max(img.height()) > 2560 {
                    let img = if img.width().max(img.height()) > 1920 { img.resize(1920, 1920, image::imageops::FilterType::Lanczos3) } else { img };
                    let mut b = std::io::Cursor::new(vec![]);
                    if img.color().has_alpha() {
                        img.to_rgba8().write_to(&mut b, image::ImageFormat::Png).map_err(|_| Error::new("image", "This picture can't be saved."))?;
                        (b.into_inner(), "png".to_string())
                    } else {
                        img.to_rgb8().write_to(&mut b, image::ImageFormat::Jpeg).map_err(|_| Error::new("image", "This picture can't be saved."))?;
                        (b.into_inner(), "jpg".to_string())
                    }
                } else {
                    (bytes.to_vec(), ext)
                }
            }
            "txt" | "log" | "md" => {
                if let Some(f) = secrets::scan_bytes(bytes).first() {
                    return Err(Error::new("secret", format!("This file seems to contain a password or key ({}, line {}). I didn't attach it.", f.masked, f.line)));
                }
                (bytes.to_vec(), "txt".into())
            }
            _ => return Err(Error::new("image", "Attach a picture (PNG, JPG, WebP) or a text file.")),
        };
        let rel = format!("niobium/proof/{}/{}-{}.{ext}", e.id, crate::entry::slug(stem), fsx::random_hex(2));
        let full = fsx::safe_join(root, &rel)?;
        fsx::write_atomic(&full, &bytes)?;
        let mut d = Doc::parse(&text);
        let mut proof = d.list("proof");
        proof.push(rel.clone());
        d.set_list("proof", &proof);
        let mut tx = Tx::new();
        tx.write(&e.path, Some(text), d.render());
        match self.finish(root, tx, vec![], Some(e.id)) {
            Ok(r) => Ok(r),
            Err(x) => {
                let _ = std::fs::remove_file(&full);
                Err(x)
            }
        }
    }

    /// Every proof file of an entry, folders expanded.
    pub fn proof_files(&self, root: &Path, id: &str) -> Result<Vec<String>> {
        let (e, _) = self.need(root, id)?;
        let mut want = e.proof.clone();
        want.push(format!("niobium/proof/{}", e.id));
        let mut out: Vec<String> = vec![];
        for w in want {
            let w = w.replace('\\', "/").trim_end_matches('/').trim_start_matches("./").to_string();
            let found = [w.clone(), format!("niobium/{w}")].into_iter().find_map(|c| fsx::safe_join(root, &c).ok().filter(|p| p.exists()).map(|p| (c, p)));
            let Some((rel, p)) = found else { continue };
            // Proof lives in the proof folder. Anything else would let an entry show private files.
            if !rel.starts_with("niobium/proof/") {
                continue;
            }
            if p.is_dir() {
                let mut v: Vec<String> = std::fs::read_dir(&p)?.flatten().filter(|f| f.path().is_file()).map(|f| format!("{rel}/{}", f.file_name().to_string_lossy())).collect();
                v.sort();
                out.extend(v);
            } else {
                out.push(rel);
            }
        }
        let mut seen = HashSet::new();
        out.retain(|x| seen.insert(x.clone()));
        Ok(out)
    }
}
