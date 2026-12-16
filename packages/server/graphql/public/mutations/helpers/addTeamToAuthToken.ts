import AuthToken from '../../../../database/types/AuthToken'
import {setLinkedAuthCookie} from '../../../../utils/authCookie'
import publishAuthTokens from '../../../../utils/publishAuthTokens'
import {revalidateYjsConnections} from '../../../../utils/tiptap/revalidateYjsConnections'
import type {GQLContext} from '../../../graphql'

// For a viewer who just joined or created a team. A session takes its teams from the database, so a team it lost can't
// come back from its old list, while a PAT or OAuth access token keeps the teams it is limited to.
// Either way an archived team stays out, even one the viewer just joined
const addTeamToAuthToken = async (context: GQLContext, teamId: string) => {
  const {authToken, dataLoader, resourceGrants} = context
  const {sub: viewerId} = authToken
  await publishAuthTokens([viewerId], dataLoader)
  // a socket that is still connecting isn't listening for the new token yet, so it reads its teams again once it connects
  await revalidateYjsConnections({userIds: [viewerId]})
  const activeTeamIds = await dataLoader.get('teamIdsByUserId').load(viewerId)
  const isAPIToken = !!resourceGrants || authToken.aud !== 'action'
  const tms = isAPIToken
    ? activeTeamIds.filter((id) => id === teamId || authToken.tms.includes(id))
    : activeTeamIds
  // the queries and subscriptions on a socket share its token
  authToken.tms = tms
  const nextAuthToken = new AuthToken({
    tms,
    sub: viewerId,
    rol: authToken.rol,
    exp: authToken.exp,
    act: authToken.act,
    aud: authToken.aud,
    scope: authToken.scope
  })
  context.authToken = nextAuthToken
  if (context.request) {
    await setLinkedAuthCookie(context, authToken, nextAuthToken)
  }
}

export default addTeamToAuthToken
