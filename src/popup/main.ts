import { sendToActiveTab, sendToBackground } from '../shared/messages'
import { getSettings, setSettings } from '../shared/settings'

const { nameEl, titleEl, urlEl, enabledEl, optionsEl, workerEl } = readPopupDom()

nameEl.textContent = chrome.runtime.getManifest().name

enabledEl.addEventListener('change', () => {
  void setSettings({ enabled: enabledEl.checked })
})

optionsEl.addEventListener('click', () => {
  void chrome.runtime.openOptionsPage()
})

void init()

function readPopupDom() {
  const name = document.querySelector('#extension-name')
  const title = document.querySelector('#page-title')
  const url = document.querySelector('#page-url')
  const enabled = document.querySelector('#enabled')
  const options = document.querySelector('#open-options')
  const worker = document.querySelector('#worker-status')

  if (
    !(name instanceof HTMLElement) ||
    !(title instanceof HTMLElement) ||
    !(url instanceof HTMLElement) ||
    !(enabled instanceof HTMLInputElement) ||
    !(options instanceof HTMLButtonElement) ||
    !(worker instanceof HTMLElement)
  ) {
    throw new Error('Popup markup is missing an expected element.')
  }

  return { nameEl: name, titleEl: title, urlEl: url, enabledEl: enabled, optionsEl: options, workerEl: worker }
}

async function init(): Promise<void> {
  const [settings, page, worker] = await Promise.all([
    getSettings(),
    sendToActiveTab({ type: 'GET_PAGE_INFO' }),
    sendToBackground({ type: 'PING' }),
  ])

  enabledEl.checked = settings.enabled

  if (page.type === 'PAGE_INFO') {
    titleEl.textContent = page.title || 'Untitled page'
    urlEl.textContent = page.url
  } else {
    titleEl.textContent = page.error
    urlEl.textContent = ''
  }

  workerEl.textContent =
    worker.type === 'PONG' ? 'Service worker: ready' : `Service worker: ${worker.error}`
}
