const HOST_ID = 'chrome-plugin-template-banner'

export function renderBanner(text: string): void {
  const host = ensureHost()
  const label = host.shadowRoot?.querySelector('.banner')
  if (label) label.textContent = text
}

export function removeBanner(): void {
  document.getElementById(HOST_ID)?.remove()
}

function ensureHost(): HTMLElement {
  const existing = document.getElementById(HOST_ID)
  if (existing) return existing

  const host = document.createElement('div')
  host.id = HOST_ID
  host.style.position = 'fixed'
  host.style.top = '0'
  host.style.left = '0'
  host.style.width = '0'
  host.style.height = '0'
  host.style.zIndex = '2147483647'
  host.style.pointerEvents = 'none'

  const shadow = host.attachShadow({ mode: 'open' })
  shadow.append(createStyle(), createBanner())
  document.documentElement.append(host)
  return host
}

function createStyle(): HTMLStyleElement {
  const style = document.createElement('style')
  style.textContent = `
    .banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      box-sizing: border-box;
      margin: 0;
      padding: 8px 16px;
      background: #1d4ed8;
      color: #f8fafc;
      font: 14px/1.4 system-ui, sans-serif;
      text-align: center;
      pointer-events: auto;
    }
  `
  return style
}

function createBanner(): HTMLDivElement {
  const banner = document.createElement('div')
  banner.className = 'banner'
  banner.setAttribute('role', 'status')
  return banner
}
