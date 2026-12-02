//! The background tracker: every few seconds, note the app (and known website) in front, and keep
//! one file per local day in the app data folder. Nothing leaves the computer.

use crate::activity::{record, site_from_title, split_at, DayLog};
use chrono::{Local, NaiveDate, TimeZone};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const SAMPLE: Duration = Duration::from_secs(5);
pub const IDLE_AFTER_SECS: u64 = 180;
pub const KEEP_DAYS: i64 = 90;
const SAVE_EVERY: Duration = Duration::from_secs(60);

pub fn day_path(dir: &Path, date: &str) -> PathBuf {
    dir.join("activity").join(format!("{date}.json"))
}

/// A missing or damaged day file reads as an empty day.
pub fn read_day(dir: &Path, date: &str) -> DayLog {
    fs::read_to_string(day_path(dir, date))
        .ok()
        .and_then(|t| serde_json::from_str::<DayLog>(&t).ok())
        .unwrap_or_else(|| DayLog { date: date.to_string(), segments: vec![] })
}

/// Writes through a temporary file so a crash never leaves half a day file.
pub fn write_day(dir: &Path, log: &DayLog) -> std::io::Result<()> {
    let path = day_path(dir, &log.date);
    fs::create_dir_all(path.parent().unwrap())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_vec(log)?)?;
    fs::rename(tmp, path)
}

/// Deletes day files older than `keep_days` before `today`.
pub fn prune(dir: &Path, today: NaiveDate, keep_days: i64) {
    let Ok(entries) = fs::read_dir(dir.join("activity")) else { return };
    let cutoff = today - chrono::Duration::days(keep_days);
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        let Some(date) = name.strip_suffix(".json").and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok()) else { continue };
        if date < cutoff {
            let _ = fs::remove_file(e.path());
        }
    }
}

fn settings_path(dir: &Path) -> PathBuf {
    dir.join("tracking.json")
}

pub fn load_enabled(dir: &Path) -> bool {
    fs::read_to_string(settings_path(dir))
        .ok()
        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
        .and_then(|v| v.get("enabled").and_then(|e| e.as_bool()))
        .unwrap_or(false)
}

pub fn save_enabled(dir: &Path, on: bool) -> std::io::Result<()> {
    fs::create_dir_all(dir)?;
    fs::write(settings_path(dir), serde_json::json!({ "enabled": on }).to_string())
}

/// What the window is told after every sample, for focus mode.
#[derive(Clone, serde::Serialize)]
pub struct Foreground {
    pub app: String,
    pub site: Option<String>,
}

struct Inner {
    enabled: bool,
    /// The window watches the foreground app during focus blocks, even with tracking off.
    watching: bool,
    log: DayLog,
    dirty: bool,
    last_save: Instant,
}

pub struct Tracker {
    dir: PathBuf,
    inner: Mutex<Inner>,
}

fn today() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

/// The first second of the local day after `date`.
fn next_midnight(date: &str) -> Option<i64> {
    let d = NaiveDate::parse_from_str(date, "%Y-%m-%d").ok()?.succ_opt()?;
    Local.from_local_datetime(&d.and_hms_opt(0, 0, 0)?).earliest().map(|t| t.timestamp())
}

impl Tracker {
    pub fn new(dir: PathBuf) -> Self {
        let date = today();
        prune(&dir, Local::now().date_naive(), KEEP_DAYS);
        let log = read_day(&dir, &date);
        let enabled = load_enabled(&dir);
        Tracker { dir, inner: Mutex::new(Inner { enabled, watching: false, log, dirty: false, last_save: Instant::now() }) }
    }

    pub fn enabled(&self) -> bool {
        self.inner.lock().unwrap().enabled
    }

    pub fn set_enabled(&self, on: bool) -> Result<(), String> {
        let mut i = self.inner.lock().unwrap();
        i.enabled = on;
        save_enabled(&self.dir, on).map_err(|e| e.to_string())
    }

    pub fn set_watching(&self, on: bool) {
        self.inner.lock().unwrap().watching = on;
    }

    pub fn save(&self) {
        let mut i = self.inner.lock().unwrap();
        if i.dirty && write_day(&self.dir, &i.log).is_ok() {
            i.dirty = false;
            i.last_save = Instant::now();
        }
    }

    /// Days from `from` to `to` (inclusive, YYYY-MM-DD); today comes from memory so it's up to the second.
    pub fn days(&self, from: &str, to: &str) -> Vec<DayLog> {
        let (Ok(a), Ok(b)) = (NaiveDate::parse_from_str(from, "%Y-%m-%d"), NaiveDate::parse_from_str(to, "%Y-%m-%d")) else { return vec![] };
        let i = self.inner.lock().unwrap();
        a.iter_days().take_while(|d| *d <= b).take(400).map(|d| {
            let key = d.format("%Y-%m-%d").to_string();
            if key == i.log.date { i.log.clone() } else { read_day(&self.dir, &key) }
        }).collect()
    }

    pub fn clear(&self) -> Result<(), String> {
        let mut i = self.inner.lock().unwrap();
        i.log.segments.clear();
        i.dirty = false;
        match fs::remove_dir_all(self.dir.join("activity")) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }

    /// One sample. Returns what's in front when tracking or watching is on and the person isn't idle.
    pub fn sample(&self) -> Option<Foreground> {
        {
            let i = self.inner.lock().unwrap();
            if !i.enabled && !i.watching {
                return None;
            }
        }
        let idle = user_idle::UserIdle::get_time().map(|t| t.as_seconds()).unwrap_or(0);
        if idle >= IDLE_AFTER_SECS {
            return None;
        }
        let win = active_win_pos_rs::get_active_window().ok()?;
        if win.process_id == std::process::id() as u64 || win.app_name.eq_ignore_ascii_case("hexflow") || win.app_name.is_empty() {
            return None;
        }
        let site = site_from_title(&win.app_name, &win.title);
        let fg = Foreground { app: win.app_name.clone(), site: site.clone() };

        let now = Local::now();
        let date = now.format("%Y-%m-%d").to_string();
        let mut i = self.inner.lock().unwrap();
        if i.enabled {
            if date != i.log.date {
                // a new day: cut the running segment at midnight and start the new file
                let mut carry = None;
                if let (Some(last), Some(midnight)) = (i.log.segments.pop(), next_midnight(&i.log.date)) {
                    let (before, after) = split_at(last, midnight);
                    i.log.segments.push(before);
                    carry = after;
                }
                let _ = write_day(&self.dir, &i.log);
                i.log = read_day(&self.dir, &date);
                i.log.segments.extend(carry);
            }
            record(&mut i.log, &fg.app, site.as_deref(), now.timestamp(), SAMPLE.as_secs() as i64);
            i.dirty = true;
            if i.last_save.elapsed() >= SAVE_EVERY && write_day(&self.dir, &i.log).is_ok() {
                i.dirty = false;
                i.last_save = Instant::now();
            }
        }
        Some(fg)
    }
}

/// True when this system lets Hexflow see other apps' windows (not a Wayland session on Linux).
pub fn platform_ok() -> bool {
    #[cfg(target_os = "linux")]
    {
        let wayland = std::env::var("XDG_SESSION_TYPE").map(|v| v == "wayland").unwrap_or(false) || std::env::var_os("WAYLAND_DISPLAY").is_some();
        let x11 = std::env::var_os("DISPLAY").is_some();
        return x11 && !wayland;
    }
    #[allow(unreachable_code)]
    true
}

#[cfg(target_os = "macos")]
#[link(name = "CoreGraphics", kind = "framework")]
unsafe extern "C" {
    fn CGPreflightScreenCaptureAccess() -> bool;
    fn CGRequestScreenCaptureAccess() -> bool;
}

/// macOS only gives window titles (needed for website names) with the Screen Recording permission.
pub fn titles_ok() -> bool {
    #[cfg(target_os = "macos")]
    return unsafe { CGPreflightScreenCaptureAccess() };
    #[allow(unreachable_code)]
    true
}

/// Asks macOS for Screen Recording (adds Hexflow to the list in System Settings).
pub fn request_titles() -> bool {
    #[cfg(target_os = "macos")]
    return unsafe { CGRequestScreenCaptureAccess() };
    #[allow(unreachable_code)]
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::activity::Segment;

    fn seg(app: &str, start: i64) -> Segment {
        Segment { app: app.into(), site: None, start, end: start + 5 }
    }

    #[test]
    fn a_day_round_trips_through_its_file() {
        let dir = tempfile::tempdir().unwrap();
        let log = DayLog { date: "2026-12-02".into(), segments: vec![seg("Code", 10)] };
        write_day(dir.path(), &log).unwrap();
        assert_eq!(read_day(dir.path(), "2026-12-02"), log);
        assert!(!dir.path().join("activity").join("2026-12-02.json.tmp").exists());
    }

    #[test]
    fn missing_or_damaged_days_read_as_empty() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(read_day(dir.path(), "2026-12-01").segments, vec![]);
        fs::create_dir_all(dir.path().join("activity")).unwrap();
        fs::write(day_path(dir.path(), "2026-12-01"), "{not json").unwrap();
        let empty = read_day(dir.path(), "2026-12-01");
        assert_eq!((empty.date.as_str(), empty.segments.len()), ("2026-12-01", 0));
    }

    #[test]
    fn keeps_only_the_last_ninety_days() {
        let dir = tempfile::tempdir().unwrap();
        for date in ["2026-08-01", "2026-09-03", "2026-09-04", "2026-12-02"] {
            write_day(dir.path(), &DayLog { date: date.into(), segments: vec![] }).unwrap();
        }
        fs::write(dir.path().join("activity").join("notes.txt"), "keep me").unwrap();
        prune(dir.path(), NaiveDate::from_ymd_opt(2026, 12, 2).unwrap(), 90);
        let mut left: Vec<_> = fs::read_dir(dir.path().join("activity")).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
        left.sort();
        assert_eq!(left, vec!["2026-09-03.json", "2026-09-04.json", "2026-12-02.json", "notes.txt"]);
    }

    #[test]
    fn remembers_whether_tracking_is_on() {
        let dir = tempfile::tempdir().unwrap();
        assert!(!load_enabled(dir.path()));
        save_enabled(dir.path(), true).unwrap();
        assert!(load_enabled(dir.path()));
        save_enabled(dir.path(), false).unwrap();
        assert!(!load_enabled(dir.path()));
    }
}
