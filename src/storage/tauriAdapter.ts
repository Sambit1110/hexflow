import { BaseDirectory, exists, mkdir, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'
import type { StorageAdapter } from './store'

const FILE = 'hexflow.json'
const base = { baseDir: BaseDirectory.AppData }

async function ensureDir() {
  if (!(await exists('', base))) await mkdir('', { ...base, recursive: true })
}

/** Stores hexflow.json in the app data folder (~/Library/Application Support/com.hextrove.hexflow on Mac, %APPDATA% on Windows). */
export function tauriAdapter(): StorageAdapter {
  return {
    async read() {
      if (!(await exists(FILE, base))) return null
      return readTextFile(FILE, base)
    },
    async write(text) {
      await ensureDir()
      await writeTextFile(FILE, text, base)
    },
    async backup(text) {
      await ensureDir()
      await writeTextFile(`hexflow.corrupt-${Date.now()}.json`, text, base)
    },
  }
}
