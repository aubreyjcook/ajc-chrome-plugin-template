import { isExtensionRequest } from '../shared/messages'
import { DEFAULT_SETTINGS, getSettings, SETTINGS_KEY, type Settings } from '../shared/settings'

const BADGE_COLOR = '#1d4ed8'

void start()

chrome.runtime.onInstalled.addListener(() => {
  void start()
})

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !(SETTINGS_KEY in changes)) return
  const next = readEnabled(changes[SETTINGS_KEY]?.newValue)
  if (next === undefined) return
  void chrome.action.setBadgeText({ text: badgeText(next) })
})

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isExtensionRequest(message) || message.type !== 'PING') return false
  sendResponse({ type: 'PONG' } satisfies { type: 'PONG' })
  return false
})

async function start(): Promise<void> {
  const stored = await chrome.storage.sync.get(SETTINGS_KEY)
  if (stored[SETTINGS_KEY] === undefined) {
    await chrome.storage.sync.set({ [SETTINGS_KEY]: DEFAULT_SETTINGS })
  }

  const settings = await getSettings()
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR })
  await chrome.action.setBadgeText({ text: badgeText(settings.enabled) })
}

function badgeText(enabled: boolean): string {
  return enabled ? 'ON' : ''
}

function readEnabled(value: unknown): boolean | undefined {
  if (typeof value !== 'object' || value === null || !('enabled' in value)) return undefined
  const enabled = (value as Settings).enabled
  return typeof enabled === 'boolean' ? enabled : undefined
}
