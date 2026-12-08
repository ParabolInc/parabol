import {parse} from '@whatwg-node/cookie-store'
import AuthToken from '../database/types/AuthToken'
import {GQLContext} from '../graphql/graphql'
import {linkJWTSessions} from './blacklistJWT'
import {createCookies, serverCookie} from './createCookieHeaders'
// for the cookieStore declaration
import '@whatwg-node/server-plugin-cookies'
import {Logger} from './Logger'

// A request made with a PAT or an OAuth access token must never be answered with a session
const isAnsweredWithSession = (context: GQLContext, authToken: AuthToken) =>
  !context.resourceGrants && authToken.aud === 'action'

export const setAuthCookie = (context: GQLContext, authToken: AuthToken) => {
  if (!context.request) {
    Logger.warn('No request object on context, cannot set auth cookie')
    return
  }
  if (!isAnsweredWithSession(context, authToken)) return
  const cookies = createCookies(authToken)
  cookies.forEach((cookie) => {
    context.request.cookieStore?.set(cookie)
  })
}

export const unsetAuthCookie = (context: GQLContext) => {
  if (!context.request) {
    Logger.warn('No request object on context, cannot unset auth cookie')
    return
  }
  const cookies = createCookies(null)
  cookies.forEach((cookie) => {
    context.request.cookieStore?.set(cookie)
  })
}

export const getAuthTokenFromCookie = (cookieHeader: string | null | undefined): string | null => {
  const cookies = parse(cookieHeader || '')
  const cookieToken = cookies.get(serverCookie)?.value ?? null
  return cookieToken
}

export const setLinkedAuthCookie = async (
  context: GQLContext,
  {jti}: AuthToken,
  nextAuthToken: AuthToken
) => {
  if (context.request && jti && isAnsweredWithSession(context, nextAuthToken)) {
    const isSessionLive = await linkJWTSessions(jti, nextAuthToken.jti)
    if (!isSessionLive) return
  }
  setAuthCookie(context, nextAuthToken)
}
