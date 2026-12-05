import {GraphQLError} from 'graphql'
import {AuthIdentityTypeEnum} from '../../../../client/types/constEnums'
import AuthIdentityMicrosoft from '../../../database/types/AuthIdentityMicrosoft'
import AuthToken from '../../../database/types/AuthToken'
import User from '../../../database/types/User'
import generateUID from '../../../generateUID'
import {logins} from '../../../metricsHandler'
import {USER_PREFERRED_NAME_LIMIT} from '../../../postgres/constants'
import {getUserByEmail} from '../../../postgres/queries/getUsersByEmails'
import {getUserById} from '../../../postgres/queries/getUsersByIds'
import updateUser from '../../../postgres/queries/updateUser'
import {setAuthCookie} from '../../../utils/authCookie'
import getSAMLURLFromEmail from '../../../utils/getSAMLURLFromEmail'
import MicrosoftServerManager from '../../../utils/MicrosoftServerManager'
import {isDeadGrant} from '../../../utils/OAuth2TokenError'
import assertAccountNotRemoved from '../../mutations/helpers/assertAccountNotRemoved'
import bootstrapNewUser from '../../mutations/helpers/bootstrapNewUser'
import {generateIdenticon} from '../../private/mutations/helpers/generateIdenticon'
import type {MutationResolvers} from '../resolverTypes'

const loginWithMicrosoft: MutationResolvers['loginWithMicrosoft'] = async (
  _source,
  {code, invitationToken, pseudoId},
  context
) => {
  const {dataLoader} = context
  const manager = await MicrosoftServerManager.init(code).catch((error: unknown) => {
    if (!isDeadGrant(error)) throw error
    throw new GraphQLError('Microsoft did not accept this sign-in. Please sign in again', {
      extensions: {code: 'UNAUTHENTICATED'}
    })
  })
  const {id} = manager
  if (!id) {
    throw new GraphQLError('Invalid login code', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {name, sub, tid} = id
  if (!id.email) {
    throw new GraphQLError('No email in Microsoft token', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const email = id.email.toLowerCase()
  if (email.length > USER_PREFERRED_NAME_LIMIT) {
    throw new GraphQLError('Email is too long', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  const [existingUser, samlURL] = await Promise.all([
    getUserByEmail(email),
    getSAMLURLFromEmail(email, dataLoader, false)
  ])

  if (samlURL) {
    throw new GraphQLError(
      'Your organization requires you to login with SSO. Reach out to support@parabol.co for more help!',
      {extensions: {code: 'SIGN_IN_WITH_SSO'}}
    )
  }
  if (existingUser) {
    assertAccountNotRemoved(existingUser)
    const {id: viewerId, identities, rol} = existingUser
    let microsoftIdentity = identities.find(
      (identity): identity is AuthIdentityMicrosoft =>
        identity.type === AuthIdentityTypeEnum.MICROSOFT
    )
    if (!microsoftIdentity) {
      const [bestIdentity] = identities
      if (bestIdentity) {
        const {type, isEmailVerified} = bestIdentity
        // the existing account could belong to a squatter. If it's theirs, they need to verify the email
        // if it's not, they need to reset the password
        if (!isEmailVerified) {
          if (type === AuthIdentityTypeEnum.LOCAL) {
            throw new GraphQLError('Try logging in with email and password', {
              extensions: {code: 'SIGN_IN_WITH_PASSWORD'}
            })
          }
          throw new GraphQLError(`Unknown identity type: ${type}`, {
            extensions: {code: 'INTERNAL_SERVER_ERROR'}
          })
        }
      }
      // they don't have any identity, so a former SSO user, now abandoned, let them have their OAuth identity and move on

      // add a microsoft identity to the user if we're sure the local isn't a squatter
      microsoftIdentity = new AuthIdentityMicrosoft({
        isEmailVerified: true,
        id: sub,
        tid
      })
      identities.push(microsoftIdentity) // mutative

      await updateUser({identities: identities.map((id) => JSON.stringify(id))}, viewerId)
    }
    // MUTATIVE
    const tms = await dataLoader.get('teamIdsByUserId').load(viewerId)
    const authToken = new AuthToken({sub: viewerId, rol, tms})
    assertAccountNotRemoved(await getUserById(viewerId))
    context.authToken = authToken
    setAuthCookie(context, authToken)
    logins.inc({method: 'microsoft'})
    return {
      userId: viewerId,
      role: context.authToken.rol,
      isNewUser: false
    }
  }

  // it's a new user!
  const userId = `microsoft-oauth2|${generateUID()}`
  const nickname = name || email.substring(0, email.indexOf('@'))
  const preferredName = nickname.length === 1 ? nickname.repeat(2) : nickname
  const identity = new AuthIdentityMicrosoft({
    id: sub,
    isEmailVerified: true,
    tid
  })
  const newUser = new User({
    id: userId,
    preferredName,
    picture: await generateIdenticon(userId, preferredName),
    email,
    identities: [identity],
    pseudoId
  })
  context.authToken = await bootstrapNewUser(newUser, !invitationToken, dataLoader)
  setAuthCookie(context, context.authToken)
  logins.inc({method: 'microsoft'})
  return {
    userId,
    role: context.authToken.rol,
    isNewUser: true
  }
}

export default loginWithMicrosoft
