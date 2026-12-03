export interface PageInfoResponse {
  type: 'PAGE_INFO'
  title: string
  url: string
}

export interface PongResponse {
  type: 'PONG'
}

export interface ErrorResponse {
  type: 'ERROR'
  error: string
}

export type ExtensionRequest = { type: 'GET_PAGE_INFO' } | { type: 'PING' }

export type ExtensionResponse = PageInfoResponse | PongResponse | ErrorResponse

export function isExtensionRequest(value: unknown): value is ExtensionRequest {
  if (!isRecord(value)) return false
  return value.type === 'GET_PAGE_INFO' || value.type === 'PING'
}

export async function sendToBackground(
  request: Extract<ExtensionRequest, { type: 'PING' }>,
): Promise<PongResponse | ErrorResponse> {
  try {
    const response: unknown = await chrome.runtime.sendMessage(request)
    if (isPong(response) || isError(response)) return response
    return { type: 'ERROR', error: 'Unexpected response from the service worker.' }
  } catch (error) {
    return { type: 'ERROR', error: errorMessage(error, 'Could not reach the service worker.') }
  }
}

export async function sendToActiveTab(
  request: Extract<ExtensionRequest, { type: 'GET_PAGE_INFO' }>,
): Promise<PageInfoResponse | ErrorResponse> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) {
    return { type: 'ERROR', error: 'No active tab.' }
  }

  try {
    const response: unknown = await chrome.tabs.sendMessage(tab.id, request)
    if (isPageInfo(response) || isError(response)) return response
    return { type: 'ERROR', error: 'Unexpected response from the content script.' }
  } catch (error) {
    return {
      type: 'ERROR',
      error: errorMessage(
        error,
        'No content script on this page. Open an http or https page and try again.',
      ),
    }
  }
}

function isPageInfo(value: unknown): value is PageInfoResponse {
  return isRecord(value) && value.type === 'PAGE_INFO' && typeof value.title === 'string' && typeof value.url === 'string'
}

function isPong(value: unknown): value is PongResponse {
  return isRecord(value) && value.type === 'PONG'
}

function isError(value: unknown): value is ErrorResponse {
  return isRecord(value) && value.type === 'ERROR' && typeof value.error === 'string'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim() !== '') return error.message
  return fallback
}
