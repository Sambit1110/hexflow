import { DEFAULT_TIMER, type TimerSettings } from './timer'
import { DEFAULT_DISTRACTIONS } from './activity'

export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  timer: TimerSettings
  autoStart: boolean
  sound: boolean
  notifications: boolean
  theme: Theme
  /** Apps and sites that count as distractions (and trigger the focus nudge). */
  distractions: string[]
  /** Nudge back to work when a distraction comes to the front during a focus block. */
  focusMode: boolean
  subjects: string[]
  /** The subject the next focus blocks count towards. */
  currentSubject: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  timer: DEFAULT_TIMER,
  autoStart: false,
  sound: true,
  notifications: true,
  theme: 'system',
  distractions: DEFAULT_DISTRACTIONS,
  focusMode: true,
  subjects: [],
  currentSubject: null,
}
