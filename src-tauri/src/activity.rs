//! What the tracker records: which app (and for browsers, which known website) was in front, as time
//! segments per local day. Window titles are only read here, in memory, and never stored.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Segment {
    pub app: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub site: Option<String>,
    /// Unix seconds.
    pub start: i64,
    pub end: i64,
}

#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
pub struct DayLog {
    pub date: String,
    pub segments: Vec<Segment>,
}

/// A new sample this close to the end of the last segment (same app and site) extends it;
/// anything later (sleep, idle, switching away) starts a new segment.
pub const MERGE_GAP: i64 = 15;

pub const OTHER_SITES: &str = "Other websites";

const BROWSER_WORDS: &[&str] = &["chrome", "edge", "firefox", "safari", "brave", "opera", "vivaldi", "chromium"];

/// Matched against the start of the *last* part of a page title (sites put their name last),
/// or the whole first part exactly ("GitHub - user/repo").
const SITES: &[(&str, &str)] = &[
    ("youtube", "YouTube"), ("instagram", "Instagram"), ("whatsapp", "WhatsApp"), ("facebook", "Facebook"),
    ("x", "X"), ("reddit", "Reddit"), ("netflix", "Netflix"), ("jiohotstar", "JioHotstar"), ("hotstar", "JioHotstar"),
    ("prime video", "Prime Video"), ("spotify", "Spotify"), ("web player", "Spotify"), ("gmail", "Gmail"),
    ("google docs", "Google Docs"), ("google sheets", "Google Sheets"), ("google slides", "Google Slides"),
    ("chatgpt", "ChatGPT"), ("linkedin", "LinkedIn"), ("github", "GitHub"), ("stack overflow", "Stack Overflow"),
    ("leetcode", "LeetCode"), ("notion", "Notion"), ("canva", "Canva"), ("amazon", "Amazon"), ("flipkart", "Flipkart"),
    ("coursera", "Coursera"), ("udemy", "Udemy"), ("physics wallah", "Physics Wallah"), ("unacademy", "Unacademy"),
    ("wikipedia", "Wikipedia"),
];

fn is_browser(app: &str) -> bool {
    let a = app.to_lowercase();
    a == "arc" || a.starts_with("arc.") || BROWSER_WORDS.iter().any(|w| a.contains(w))
}

/// "(3) YouTube and 2 more pages" → "youtube"
fn tidy(part: &str) -> String {
    let mut s = part.trim().to_lowercase();
    if s.starts_with('(') {
        if let Some(close) = s.find(") ") {
            if s[1..close].chars().all(|c| c.is_ascii_digit() || c == '+') {
                s = s[close + 2..].to_string();
            }
        }
    }
    if let Some(i) = s.find(" and ") {
        if s.ends_with(" more pages") || s.ends_with(" more page") {
            s.truncate(i);
        }
    }
    s.trim().to_string()
}

fn known(part: &str, exact: bool) -> Option<&'static str> {
    SITES.iter().find(|(p, _)| {
        if exact || p.len() <= 2 {
            part == *p
        } else {
            part.starts_with(p) && part[p.len()..].chars().next().is_none_or(|c| !c.is_alphanumeric())
        }
    }).map(|(_, name)| *name)
}

pub fn site_from_title(app: &str, title: &str) -> Option<String> {
    if !is_browser(app) {
        return None;
    }
    let clean: String = title.chars().filter(|c| !matches!(c, '\u{200b}' | '\u{200e}' | '\u{200f}')).collect();
    let mut parts: Vec<&str> = vec![clean.trim()];
    for sep in [" - ", " — ", " – ", " | ", " • ", " · ", " / "] {
        parts = parts.iter().flat_map(|p| p.split(sep)).map(str::trim).filter(|p| !p.is_empty()).collect();
    }
    // drop the browser's own name and the profile name some browsers add ("Personal - Microsoft Edge")
    while let Some(last) = parts.last() {
        let l = last.to_lowercase();
        let browserish = BROWSER_WORDS.iter().any(|w| l.contains(w)) || l == "brave" || l == "arc";
        let profile = parts.len() > 1 && matches!(l.as_str(), "personal" | "work" | "school") || l.starts_with("profile ");
        if browserish || profile { parts.pop(); } else { break; }
    }
    let last = tidy(parts.last()?);
    let first = tidy(parts.first()?);
    let name = known(&last, false).or_else(|| if parts.len() > 1 { known(&first, true) } else { None });
    Some(name.unwrap_or(OTHER_SITES).to_string())
}

pub fn record(log: &mut DayLog, app: &str, site: Option<&str>, at: i64, step: i64) {
    if let Some(last) = log.segments.last_mut() {
        if last.app == app && last.site.as_deref() == site && at >= last.start && at - last.end <= MERGE_GAP {
            last.end = last.end.max(at + step);
            return;
        }
    }
    log.segments.push(Segment { app: app.to_string(), site: site.map(str::to_string), start: at, end: at + step });
}

/// Splits a segment that runs past `midnight` (the next day's first second) into two.
pub fn split_at(seg: Segment, midnight: i64) -> (Segment, Option<Segment>) {
    if seg.start < midnight && seg.end > midnight {
        let after = Segment { start: midnight, ..seg.clone() };
        (Segment { end: midnight, ..seg }, Some(after))
    } else {
        (seg, None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn site(app: &str, title: &str) -> Option<String> {
        site_from_title(app, title)
    }

    #[test]
    fn knows_sites_from_browser_titles() {
        assert_eq!(site("Google Chrome", "Lofi beats to study to - YouTube - Google Chrome").as_deref(), Some("YouTube"));
        assert_eq!(site("Microsoft Edge", "(3) YouTube and 2 more pages - Personal - Microsoft​ Edge").as_deref(), Some("YouTube"));
        assert_eq!(site("Safari", "Instagram").as_deref(), Some("Instagram"));
        assert_eq!(site("Google Chrome", "(12) WhatsApp - Google Chrome").as_deref(), Some("WhatsApp"));
        assert_eq!(site("Firefox", "Inbox (4) - me@example.com - Gmail — Mozilla Firefox").as_deref(), Some("Gmail"));
        assert_eq!(site("Brave Browser", "Two Sum - LeetCode - Brave").as_deref(), Some("LeetCode"));
        assert_eq!(site("chrome.exe", "Home / X - Google Chrome").as_deref(), Some("X"));
    }

    #[test]
    fn a_search_about_a_site_is_not_that_site() {
        assert_eq!(site("Google Chrome", "youtube study tips - Google Search - Google Chrome").as_deref(), Some(OTHER_SITES));
    }

    #[test]
    fn other_apps_have_no_site() {
        assert_eq!(site("Code", "main.rs - hexflow - Visual Studio Code"), None);
        assert_eq!(site("WhatsApp", "WhatsApp"), None);
        // without the Screen Recording permission macOS gives no title
        assert_eq!(site("Google Chrome", ""), None);
    }

    #[test]
    fn samples_close_together_extend_one_segment() {
        let mut log = DayLog::default();
        record(&mut log, "Code", None, 100, 5);
        record(&mut log, "Code", None, 105, 5);
        record(&mut log, "Code", None, 110, 5);
        assert_eq!(log.segments, vec![Segment { app: "Code".into(), site: None, start: 100, end: 115 }]);
    }

    #[test]
    fn a_new_app_site_or_a_gap_starts_a_new_segment() {
        let mut log = DayLog::default();
        record(&mut log, "Google Chrome", Some("YouTube"), 100, 5);
        record(&mut log, "Google Chrome", Some("Gmail"), 105, 5);
        record(&mut log, "Google Chrome", Some("Gmail"), 400, 5); // the computer slept
        let starts: Vec<_> = log.segments.iter().map(|s| (s.site.clone().unwrap(), s.start, s.end)).collect();
        assert_eq!(starts, vec![("YouTube".into(), 100, 105), ("Gmail".into(), 105, 110), ("Gmail".into(), 400, 405)]);
    }

    #[test]
    fn splits_a_segment_at_midnight() {
        let seg = Segment { app: "Code".into(), site: None, start: 90, end: 130 };
        let (a, b) = split_at(seg.clone(), 100);
        assert_eq!((a.start, a.end), (90, 100));
        assert_eq!(b.map(|s| (s.start, s.end)), Some((100, 130)));
        assert_eq!(split_at(seg.clone(), 200), (seg, None));
    }
}
