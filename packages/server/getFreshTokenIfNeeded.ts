import {isEqualWhenSerialized} from '../client/shared/isEqualWhenSerialized'
import {Threshold} from '../client/types/constEnums'
import AuthToken from './database/types/AuthToken'
import {fromEpochSeconds} from './utils/epochTime'
import getSessionStartedAt from './utils/getSessionStartedAt'

export const getFreshTokenIfNeeded = (authToken: AuthToken, tmsDB: string[]) => {
  const {exp, tms} = authToken
  const tokenExpiration = fromEpochSeconds(exp)
  const timeLeftOnToken = tokenExpiration.getTime() - Date.now()
  const tmsIsValid = isEqualWhenSerialized(tmsDB, tms)
  if (timeLeftOnToken < Threshold.REFRESH_JWT_AFTER || !tmsIsValid) {
    const nextAuthToken = new AuthToken({
      ...authToken,
      tms: tmsDB,
      auth_time: getSessionStartedAt(authToken)
    })
    return nextAuthToken
  }
  return null
}
