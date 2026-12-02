/** Making sense of what the tracker recorded: names people recognise, totals, and distraction time. */

export interface Segment { app: string; site?: string; start: number; end: number }
export interface DayActivity { date: string; segments: Segment[] }

export const DEFAULT_DISTRACTIONS = ['YouTube', 'Instagram', 'Facebook', 'X', 'Reddit', 'Netflix', 'JioHotstar', 'Prime Video']

/** Windows reports program file names; show what people call them. */
const FRIENDLY: Record<string, string> = {
  chrome: 'Google Chrome', msedge: 'Microsoft Edge', firefox: 'Firefox', brave: 'Brave', opera: 'Opera',
  code: 'VS Code', 'visual studio code': 'VS Code', winword: 'Word', excel: 'Excel', powerpnt: 'PowerPoint',
  onenote: 'OneNote', outlook: 'Outlook', explorer: 'File Explorer', notepad: 'Notepad', 'notepad++': 'Notepad++',
  whatsapp: 'WhatsApp', telegram: 'Telegram', discord: 'Discord', spotify: 'Spotify', teams: 'Teams', 'ms-teams': 'Teams',
  zoom: 'Zoom', acrobat: 'Acrobat', acrord32: 'Acrobat Reader', idea64: 'IntelliJ IDEA', pycharm64: 'PyCharm',
  windowsterminal: 'Terminal', cmd: 'Command Prompt', powershell: 'PowerShell', vlc: 'VLC',
}

export function friendlyApp(app: string): string {
  const key = app.trim().replace(/\.exe$/i, '').toLowerCase()
  return FRIENDLY[key] ?? app.replace(/\.exe$/i, '')
}

export function labelOf(s: Pick<Segment, 'app' | 'site'>): string {
  return s.site ?? friendlyApp(s.app)
}

export function isDistraction(label: string, distractions: string[]): boolean {
  const l = label.toLowerCase()
  return distractions.some((d) => d.toLowerCase() === l)
}

export interface Row { label: string; sec: number; distraction: boolean }

export function summarise(segments: Segment[], distractions: string[]): { activeSec: number; distractedSec: number; rows: Row[] } {
  const totals = new Map<string, number>()
  for (const s of segments) {
    const sec = Math.max(0, s.end - s.start)
    const label = labelOf(s)
    totals.set(label, (totals.get(label) ?? 0) + sec)
  }
  const rows = [...totals].map(([label, sec]) => ({ label, sec, distraction: isDistraction(label, distractions) }))
    .sort((a, b) => b.sec - a.sec || a.label.localeCompare(b.label))
  const activeSec = rows.reduce((n, r) => n + r.sec, 0)
  const distractedSec = rows.filter((r) => r.distraction).reduce((n, r) => n + r.sec, 0)
  return { activeSec, distractedSec, rows }
}

export function spanText(sec: number): string {
  if (sec < 60) return 'under 1m'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (!h) return `${m}m`
  return m ? `${h}h ${m}m` : `${h}h`
}
