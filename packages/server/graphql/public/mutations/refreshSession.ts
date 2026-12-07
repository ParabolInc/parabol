import {GraphQLError} from 'graphql'
import AuthToken from '../../../database/types/AuthToken'
import {setAuthCookie} from '../../../utils/authCookie'
import {refreshJWTSession} from '../../../utils/blacklistJWT'
import {MutationResolvers} from '../resolverTypes'

const refreshSession: MutationResolvers['refreshSession'] = async (_source, {}, context) => {
  const {authToken, dataLoader} = context
  const {rol, sub, jti} = authToken!
  const tokenTeamIds = context.tokenTeamIds ?? authToken!.tms

  if (rol === 'impersonate') {
    throw new GraphQLError('Cannot refresh an impersonation session', {
      extensions: {code: 'FORBIDDEN'}
    })
  }

  const user = await dataLoader.get('users').load(sub)
  if (!user) {
    throw new GraphQLError('User not found', {extensions: {code: 'NOT_FOUND'}})
  }

  const tms = await dataLoader.get('teamIdsByUserId').load(sub)
  // Tabs share one cookie, so a current token may be in use by the tab that just got it
  const isCurrent =
    rol === user.rol && new Set(tms).symmetricDifference(new Set(tokenTeamIds)).size === 0
  if (isCurrent) return true

  const nextAuthToken = new AuthToken({sub, rol: user.rol, tms})
  if (jti) {
    const hasLostAccess = rol !== user.rol || tokenTeamIds.some((teamId) => !tms.includes(teamId))
    const refreshedJti = await refreshJWTSession(jti, nextAuthToken.jti, {
      refreshedAt: hasLostAccess ? undefined : Date.now()
    })
    if (!refreshedJti) {
      throw new GraphQLError('Not signed in', {extensions: {code: 'UNAUTHENTICATED'}})
    }
    nextAuthToken.jti = refreshedJti
  }

  context.authToken = nextAuthToken
  setAuthCookie(context, nextAuthToken)
  return true
}

export default refreshSession
