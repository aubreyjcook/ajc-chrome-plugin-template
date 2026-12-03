import { getSettings, setSettings, SETTINGS_KEY, type Settings } from '../shared/settings'

const { nameEl, formEl, enabledEl, bannerTextEl, statusEl } = readOptionsDom()

nameEl.textContent = `${chrome.runtime.getManifest().name} options`

formEl.addEventListener('submit', (event) => {
  event.preventDefault()
  const bannerText = bannerTextEl.value.trim()
  if (bannerText === '') {
    statusEl.textContent = 'Banner text cannot be empty.'
    return
  }

  void save({ enabled: enabledEl.checked, bannerText })
})

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !(SETTINGS_KEY in changes)) return
  void getSettings().then((settings) => {
    const editingText = document.activeElement === bannerTextEl
    showSettings(settings, editingText)
  })
})

void getSettings().then(showSettings)

function readOptionsDom() {
  const name = document.querySelector('#extension-name')
  const form = document.querySelector('#settings-form')
  const enabled = document.querySelector('#enabled')
  const bannerText = document.querySelector('#banner-text')
  const status = document.querySelector('#status')

  if (
    !(name instanceof HTMLElement) ||
    !(form instanceof HTMLFormElement) ||
    !(enabled instanceof HTMLInputElement) ||
    !(bannerText instanceof HTMLInputElement) ||
    !(status instanceof HTMLElement)
  ) {
    throw new Error('Options markup is missing an expected element.')
  }

  return { nameEl: name, formEl: form, enabledEl: enabled, bannerTextEl: bannerText, statusEl: status }
}

function showSettings(settings: Settings, preserveBannerDraft = false): void {
  enabledEl.checked = settings.enabled
  if (!preserveBannerDraft) bannerTextEl.value = settings.bannerText
}

async function save(settings: Settings): Promise<void> {
  await setSettings(settings)
  statusEl.textContent = 'Saved.'
}
