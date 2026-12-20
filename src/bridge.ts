import type { State, Action } from './model'
export type Command =
  | Action
  | { type: 'check'; id?: string }
  | { type: 'state' }
  | { type: 'restore'; raw: string }
  | { type: 'history'; id: string; endpoint: string }
export type Result = { state: State; id?: string; message?: string }
export async function call(command: Command): Promise<Result> {
  const response = await chrome.runtime.sendMessage(command)
  if (!response || response.error)
    throw Error(response?.error || 'PriceGuard is restarting. Try again.')
  return response
}
export function openWatch(id?: string) {
  return chrome.tabs.create({
    url: chrome.runtime.getURL('index.html') + (id ? '#' + encodeURIComponent(id) : ''),
  })
}
