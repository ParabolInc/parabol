import {unsetAuthCookie} from '../../../utils/authCookie'
import {isImpersonation} from '../../../utils/authorization'
import {blacklistJWTSession} from '../../../utils/blacklistJWT'
import {revalidateYjsConnections} from '../../../utils/tiptap/revalidateYjsConnections'
import {MutationResolvers} from '../resolverTypes'

const signOut: MutationResolvers['signOut'] = async (_source, {keepLiveSession}, context) => {
  const {authToken, dataLoader} = context
  if (
    keepLiveSession &&
    authToken &&
    authToken.exp * 1000 > Date.now() &&
    !isImpersonation(authToken)
  ) {
    const viewer = await dataLoader.get('users').load(authToken.sub)
    if (viewer && !viewer.isRemoved) return true
  }
  if (authToken?.jti) {
    await blacklistJWTSession(authToken.jti)
    await revalidateYjsConnections({userIds: [authToken.sub], hasEndedSession: true})
  }
  unsetAuthCookie(context)
  return true
}

export default signOut
