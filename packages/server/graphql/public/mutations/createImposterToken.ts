import {GraphQLError} from 'graphql'
import ms from 'ms'
import AuthToken from '../../../database/types/AuthToken'
import {getUserByEmail} from '../../../postgres/queries/getUsersByEmails'
import {setLinkedAuthCookie} from '../../../utils/authCookie'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const createImposterToken: MutationResolvers['createImposterToken'] = async (
  _source,
  {email, userId},
  context
) => {
  const {authToken, dataLoader} = context
  const viewerId = getUserId(authToken)

  // VALIDATION
  const user = userId
    ? await dataLoader.get('users').load(userId)
    : email
      ? await getUserByEmail(email)
      : null

  if (!user) {
    throw new GraphQLError('User not found', {extensions: {code: 'NOT_FOUND'}})
  }

  // RESOLUTION
  // For just graphql it would be sufficient to just give enough time to initalize the websocket connection
  // For pages though, each page opens a new websocket connection, so the token needs to be valid for longer
  const tms = await dataLoader.get('teamIdsByUserId').load(user.id)
  await setLinkedAuthCookie(
    context,
    authToken,
    new AuthToken({
      sub: user.id,
      tms,
      rol: 'impersonate',
      lifespan_ms: ms('2h'),
      act: {sub: viewerId}
    })
  )
  return {userId: user.id}
}

export default createImposterToken
