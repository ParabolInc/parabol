// Firefox < 140 (released 2025-06-24) does not support cookieStore API
import Cookies from 'js-cookie'

const cookieName = 'authToken'

export const getAuthCookie = (global: Window) => {
  if (!global) return null
  return Cookies.get(cookieName) ?? null
}

export const onAuthCookieChange = (global: Window, callback: (token: string | null) => void) => {
  if (!global) return undefined
  const cookieStore = global.cookieStore
  if (!cookieStore) {
    return undefined
  }

  const listener = (event: CookieChangeEvent) => {
    const isAuthCookieChange = [...event.changed, ...event.deleted].some(
      (change) => change.name === cookieName
    )
    // the cookie as it is now, since another change may have landed before this event
    if (isAuthCookieChange) callback(getAuthCookie(global))
  }
  cookieStore.addEventListener('change', listener)
  return () => {
    cookieStore.removeEventListener('change', listener)
  }
}
