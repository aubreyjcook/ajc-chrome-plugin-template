import { renderBanner, removeBanner } from './banner'
import { isExtensionRequest } from '../shared/messages'
import { getSettings, SETTINGS_KEY, type Settings } from '../shared/settings'

void getSettings().then(applySettings)

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !(SETTINGS_KEY in changes)) return
  void getSettings().then(applySettings)
})

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isExtensionRequest(message) || message.type !== 'GET_PAGE_INFO') return false
  sendResponse({
    type: 'PAGE_INFO',
    title: document.title,
    url: location.href,
  })
  return false
})

function applySettings(settings: Settings): void {
  if (settings.enabled) {
    renderBanner(settings.bannerText)
    return
  }
  removeBanner()
}
