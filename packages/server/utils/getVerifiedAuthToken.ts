import {verify} from 'jsonwebtoken'
import type AuthToken from '../database/types/AuthToken'
import {Logger} from './Logger'

const SERVER_SECRET_BUFFER = Buffer.from(process.env.SERVER_SECRET!, 'base64')

export const CLOCK_TOLERANCE_SECONDS = 10

const getVerifiedAuthToken = (
  jwt: string | undefined | null,
  logErrors = true,
  audience = 'action',
  ignoreExpiration = false
): AuthToken | null => {
  if (!jwt) {
    return null
  }
  try {
    const authToken = verify(jwt, SERVER_SECRET_BUFFER, {
      algorithms: ['HS256'],
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      ignoreExpiration
    }) as AuthToken
    return authToken.aud === audience ? authToken : null
  } catch (e) {
    if (logErrors) {
      const error = e instanceof Error ? e : new Error('Verify auth token failed')
      Logger.warn(error, {tags: {jwt}})
    }
    return null
  }
}

export default getVerifiedAuthToken
