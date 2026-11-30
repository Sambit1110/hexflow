import { DEFAULT_TIMER, type TimerSettings } from './timer'

export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  timer: TimerSettings
  autoStart: boolean
  sound: boolean
  notifications: boolean
  theme: Theme
}

export const DEFAULT_SETTINGS: Settings = {
  timer: DEFAULT_TIMER,
  autoStart: false,
  sound: true,
  notifications: true,
  theme: 'system',
}
