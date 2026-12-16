import {CookieListItem, getCookieString} from '@whatwg-node/cookie-store'
import type AuthToken from '../database/types/AuthToken'
import encodeAuthToken, {encodeUnsignedAuthToken} from './encodeAuthToken'

/**
 * We use one secure httpOnly cookie which is signed and used for authentication
 * A second one is client readable and just used for the client to determine the auth state
 */
export const serverCookie = '__Host-Http-authToken'
const clientCookie = 'authToken'

export const createCookies = (token: AuthToken | null) => {
  const serverValue = token ? encodeAuthToken(token) : ''
  const clientValue = token ? encodeUnsignedAuthToken(token) : ''
  const expires = token ? token.exp * 1000 : Date.now()

  return [
    {
      name: serverCookie,
      value: serverValue,
      expires,
      domain: null,
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: true
    },
    {
      name: clientCookie,
      value: clientValue,
      expires,
      domain: null,
      path: '/'
    }
  ] as CookieListItem[]
}

const createCookieHeaders = (authToken: AuthToken) => {
  const cookies = createCookies(authToken)
  return cookies.map(getCookieString)
}

export default createCookieHeaders
