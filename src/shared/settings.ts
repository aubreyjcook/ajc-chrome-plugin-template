export interface Settings {
  enabled: boolean
  bannerText: string
}

export const SETTINGS_KEY = 'settings'

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  bannerText: 'Hello from the extension',
}

export async function getSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get(SETTINGS_KEY)
  return readSettings(stored[SETTINGS_KEY])
}

export async function setSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch }
  await chrome.storage.sync.set({ [SETTINGS_KEY]: next })
  return next
}

function readSettings(value: unknown): Settings {
  const record = isRecord(value) ? value : {}
  const bannerText = record.bannerText

  return {
    enabled: typeof record.enabled === 'boolean' ? record.enabled : DEFAULT_SETTINGS.enabled,
    bannerText:
      typeof bannerText === 'string' && bannerText.trim() !== ''
        ? bannerText
        : DEFAULT_SETTINGS.bannerText,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
