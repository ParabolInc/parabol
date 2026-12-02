import {getBlacklistJWTKey, getBlacklistJWTSessionKey, getLostTeamKey} from './getBlacklistJWTKey'
import getRedis from './getRedis'

interface SessionToken {
  sub: string
  iat: number
  jti?: string
  tms?: string[]
}

// A refreshed token can't make new requests or open sockets, but a socket that verified it before the refresh keeps it,
// like a Yjs socket. Every token on a socket was checked when it got there, or minted with a new jti, and a refresh
// that took a role away blacklists the token as signed out.
// Losing a team doesn't end a session: the team's record blocks it in every token issued before the loss. The team is
// taken out of a token before refreshSession sees it, so a refresh may find nothing to change, and the next socket
// upgrade replaces the cookie
export const getRevokedAccess = async (
  {sub, iat, jti, tms}: SessionToken,
  isOpenSocket = false
) => {
  const teamIds = tms ?? []
  const [invalidBefore, jtiBlacklisted, ...teamsLostAt] = await getRedis().mget(
    getBlacklistJWTKey(sub),
    getBlacklistJWTSessionKey(jti ?? ''), // 'jwt:jti:' is never written, so resolves null when jti absent
    ...teamIds.map((teamId) => getLostTeamKey(sub, teamId))
  )
  const isRefreshedOnOpenSocket = isOpenSocket && !!jtiBlacklisted?.startsWith('refreshed:')
  const isEnded =
    iat < Number(invalidBefore) || (!!jti && !!jtiBlacklisted && !isRefreshedOnOpenSocket)
  const lostTeamIds = teamIds.filter((_, idx) => iat < Number(teamsLostAt[idx]))
  return {isEnded, lostTeamIds}
}

const checkBlacklistJWT = async (
  {sub, iat, jti}: {sub: string; iat: number; jti?: string},
  isOpenSocket = false
) => (await getRevokedAccess({sub, iat, jti}, isOpenSocket)).isEnded

export default checkBlacklistJWT
