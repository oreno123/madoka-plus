const API_KEY_KEY = 'apiKey'

export async function saveApiKey(key: string): Promise<void> {
  await chrome.storage.local.set({ [API_KEY_KEY]: key })
}

export async function getApiKey(): Promise<string | null> {
  const result = await chrome.storage.local.get([API_KEY_KEY])
  return result[API_KEY_KEY] || null
}

export async function hasApiKey(): Promise<boolean> {
  const key = await getApiKey()
  return key !== null && key.trim().length > 0
}

export async function clearApiKey(): Promise<void> {
  await chrome.storage.local.remove([API_KEY_KEY])
}

export async function hasAnyApiKey(): Promise<boolean> {
  const [directKey, backendKey] = await Promise.all([
    getApiKey(),
    getBackendApiKey(),
  ])
  return (directKey !== null && directKey.trim().length > 0) || 
         (backendKey !== null && backendKey.trim().length > 0)
}

const BACKEND_API_KEY_KEY = 'backendApiKey'
const BACKEND_TOKEN_KEY = 'backendToken'
const BACKEND_USERNAME_KEY = 'backendUsername'

export async function saveBackendApiKey(key: string): Promise<void> {
  await chrome.storage.local.set({ [BACKEND_API_KEY_KEY]: key })
}

export async function getBackendApiKey(): Promise<string | null> {
  const result = await chrome.storage.local.get([BACKEND_API_KEY_KEY])
  return result[BACKEND_API_KEY_KEY] || null
}

export async function clearBackendApiKey(): Promise<void> {
  await chrome.storage.local.remove([BACKEND_API_KEY_KEY])
}

export async function saveBackendToken(token: string): Promise<void> {
  await chrome.storage.local.set({ [BACKEND_TOKEN_KEY]: token })
}

export async function getBackendToken(): Promise<string | null> {
  const result = await chrome.storage.local.get([BACKEND_TOKEN_KEY])
  return result[BACKEND_TOKEN_KEY] || null
}

export async function clearBackendToken(): Promise<void> {
  await chrome.storage.local.remove([BACKEND_TOKEN_KEY])
}

export async function saveBackendUsername(username: string): Promise<void> {
  await chrome.storage.local.set({ [BACKEND_USERNAME_KEY]: username })
}

export async function getBackendUsername(): Promise<string | null> {
  const result = await chrome.storage.local.get([BACKEND_USERNAME_KEY])
  return result[BACKEND_USERNAME_KEY] || null
}

export async function clearBackendUsername(): Promise<void> {
  await chrome.storage.local.remove([BACKEND_USERNAME_KEY])
}

const BACKEND_URL_KEY = 'backendUrl'

export async function saveBackendUrl(url: string): Promise<void> {
  await chrome.storage.local.set({ [BACKEND_URL_KEY]: url })
}

export async function getBackendUrl(): Promise<string | null> {
  const result = await chrome.storage.local.get([BACKEND_URL_KEY])
  return result[BACKEND_URL_KEY] || null
}

export async function clearBackendUrl(): Promise<void> {
  await chrome.storage.local.remove([BACKEND_URL_KEY])
}

export async function clearAllData(): Promise<void> {
  await chrome.storage.local.clear()
}
