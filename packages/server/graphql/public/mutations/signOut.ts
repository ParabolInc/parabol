import {unsetAuthCookie} from '../../../utils/authCookie'
import {blacklistJWTSession, getRefreshedJWTSession} from '../../../utils/blacklistJWT'
import getRequestCredential from '../../../utils/getRequestCredential'
import getVerifiedAuthToken from '../../../utils/getVerifiedAuthToken'
import {revalidateYjsConnections} from '../../../utils/tiptap/revalidateYjsConnections'
import type {GQLContext} from '../../graphql'
import {MutationResolvers} from '../resolverTypes'

const getRefreshedRequestToken = async ({request}: GQLContext) => {
  if (!request) return null
  const {headers} = request
  const credential = getRequestCredential({
    cookie: headers.get('cookie'),
    authorization: headers.get('authorization'),
    applicationAuthorization: headers.get('x-application-authorization')
  })
  if (credential.kind !== 'session') return null
  const requestToken = getVerifiedAuthToken(credential.token, false)
  if (!requestToken?.jti) return null
  const refreshedJti = await getRefreshedJWTSession(requestToken.jti)
  return refreshedJti ? requestToken : null
}

const signOut: MutationResolvers['signOut'] = async (_source, {}, context) => {
  const signedOutToken = context.authToken ?? (await getRefreshedRequestToken(context))
  if (signedOutToken?.jti) {
    await blacklistJWTSession(signedOutToken.jti)
    await revalidateYjsConnections({userIds: [signedOutToken.sub], hasEndedSession: true})
  }
  unsetAuthCookie(context)
  return true
}

export default signOut
