const WINDOWS_RESERVED_NAMES: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

fn is_windows_reserved_name(name: &str) -> bool {
    let normalized = name.trim_end_matches(|c: char| c == '.' || c.is_whitespace());
    if normalized.is_empty() {
        return false;
    }

    // Windows device resolution inspects the base component before the first `.` or `:`
    // and ignores trailing spaces on that base stem.
    let base = normalized
        .split(['.', ':'])
        .next()
        .unwrap_or(normalized)
        .trim_end_matches(char::is_whitespace);

    let upper = base.to_ascii_uppercase();
    WINDOWS_RESERVED_NAMES.contains(&upper.as_str())
}

/// Hardened filename sanitization rejecting traversal tokens, null bytes, control chars,
/// illegal filesystem characters, trailing dots/spaces, and Windows reserved device names.
pub fn sanitize_untrusted_filename(raw: &str) -> Result<String, String> {
    if raw.contains('\0') {
        return Err("Filename contains null byte".to_string());
    }
    if raw.chars().any(char::is_control) {
        return Err("Filename contains invalid control characters".to_string());
    }
    if raw.contains('/') || raw.contains('\\') {
        return Err("Filename must not contain directory separators".to_string());
    }

    let raw_trimmed = raw.trim();
    if raw_trimmed.is_empty() || raw_trimmed.chars().all(|c| c == '.') {
        return Err("Filename resolves to empty or traversal token".to_string());
    }

    if is_windows_reserved_name(raw_trimmed) {
        return Err(format!(
            "Filename '{}' uses a reserved Windows device name",
            raw_trimmed
        ));
    }

    let cleaned: String = raw_trimmed
        .chars()
        .filter(|&c| !matches!(c, ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect();

    let trimmed = cleaned
        .trim()
        .trim_end_matches(|c: char| c == '.' || c.is_whitespace());
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." || trimmed.chars().all(|c| c == '.')
    {
        return Err("Filename resolves to empty or traversal token".to_string());
    }

    if is_windows_reserved_name(trimmed) {
        return Err(format!(
            "Filename '{}' uses a reserved Windows device name",
            trimmed
        ));
    }

    // Cap single filename component length safely below OS limits (255 bytes)
    if trimmed.len() > 200 {
        let mut truncated = trimmed.chars().take(180).collect::<String>();
        truncated.push_str(".bin");
        return Ok(truncated);
    }

    Ok(trimmed.to_string())
}

/// Sanitizes an untrusted relative path component-by-component, rejecting `..`, drive letters,
/// UNC prefixes, or absolute roots.
pub fn sanitize_untrusted_relative_path(raw_rel: &str) -> Result<Vec<String>, String> {
    if raw_rel.contains('\0') {
        return Err("Relative path contains null byte".to_string());
    }
    if raw_rel.starts_with('/') || raw_rel.starts_with('\\') {
        return Err("Absolute paths are forbidden in incoming transfers".to_string());
    }
    // Reject Windows drive prefixes like C:\ or C:
    if raw_rel.len() >= 2 && raw_rel.as_bytes()[1] == b':' {
        return Err("Drive-letter paths are forbidden in incoming transfers".to_string());
    }

    let mut components = Vec::new();
    for segment in raw_rel.split(&['/', '\\'][..]) {
        if segment.is_empty() || segment == "." {
            continue;
        }
        if segment == ".." {
            return Err("Path traversal ('..') detected in incoming transfer path".to_string());
        }
        let clean = sanitize_untrusted_filename(segment)?;
        components.push(clean);
    }

    if components.is_empty() {
        return Err("Relative path has no valid components".to_string());
    }

    Ok(components)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_all_windows_reserved_device_names_and_variants() {
        let reserved_cases = [
            "CON",
            "con",
            "Con",
            "CON.txt",
            "con.txt",
            "CON.tar.gz",
            "CON.",
            "CON..",
            "CON ",
            "CON. ",
            "CON .txt",
            "CON.txt ",
            "NUL",
            "nul",
            "NUL.log",
            "PRN",
            "prn.pdf",
            "AUX",
            "aux.dat",
            "COM1",
            "COM2",
            "COM3",
            "COM4",
            "COM5",
            "COM6",
            "COM7",
            "COM8",
            "COM9",
            "COM1.txt",
            "COM1.data",
            "LPT1",
            "LPT2",
            "LPT3",
            "LPT4",
            "LPT5",
            "LPT6",
            "LPT7",
            "LPT8",
            "LPT9",
            "LPT9.log",
            "lpt4.bin",
        ];

        for case in reserved_cases {
            assert!(
                sanitize_untrusted_filename(case).is_err(),
                "expected reserved filename '{}' to be rejected",
                case
            );
        }

        assert!(sanitize_untrusted_relative_path("docs/CON.txt").is_err());
        assert!(sanitize_untrusted_relative_path("COM1/payload.bin").is_err());
    }

    #[test]
    fn accepts_legitimate_and_unicode_filenames_while_blocking_traversal() {
        assert_eq!(
            sanitize_untrusted_filename("console.txt").unwrap(),
            "console.txt"
        );
        assert_eq!(
            sanitize_untrusted_filename("null_check.log").unwrap(),
            "null_check.log"
        );
        assert_eq!(
            sanitize_untrusted_filename("com10.txt").unwrap(),
            "com10.txt"
        );
        assert_eq!(sanitize_untrusted_filename("lpt0.log").unwrap(), "lpt0.log");
        assert_eq!(
            sanitize_untrusted_filename(".gitignore").unwrap(),
            ".gitignore"
        );
        assert_eq!(
            sanitize_untrusted_filename("東京_写真_2026.png").unwrap(),
            "東京_写真_2026.png"
        );
        assert_eq!(
            sanitize_untrusted_filename("résumé (final).pdf").unwrap(),
            "résumé (final).pdf"
        );

        assert!(sanitize_untrusted_filename("").is_err());
        assert!(sanitize_untrusted_filename(".").is_err());
        assert!(sanitize_untrusted_filename("..").is_err());
        assert!(sanitize_untrusted_filename("...").is_err());
        assert!(sanitize_untrusted_filename("bad\0name.txt").is_err());
        assert!(sanitize_untrusted_filename("bad\nname.txt").is_err());
        assert!(sanitize_untrusted_filename("sub/file.txt").is_err());
        assert!(sanitize_untrusted_relative_path("../secret.txt").is_err());
        assert!(sanitize_untrusted_relative_path("..\\secret.txt").is_err());
    }
}
