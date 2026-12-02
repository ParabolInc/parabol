import type AuthToken from '../database/types/AuthToken'
import {getRevokedAccess} from './checkBlacklistJWT'

// null once the session has ended, or else the same token without the teams it lost.
// The token changes in place, because every operation on a socket shares the socket's token
const removeRevokedAccess = async (authToken: AuthToken, isOpenSocket = false) => {
  const {isEnded, lostTeamIds} = await getRevokedAccess(authToken, isOpenSocket)
  if (isEnded) return null
  if (lostTeamIds.length > 0) {
    authToken.tms = authToken.tms.filter((teamId) => !lostTeamIds.includes(teamId))
  }
  return authToken
}

export default removeRevokedAccess
