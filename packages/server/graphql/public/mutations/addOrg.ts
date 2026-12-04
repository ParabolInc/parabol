import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import toTeamMemberId from 'parabol-client/utils/relay/toTeamMemberId'
import AuthToken from '../../../database/types/AuthToken'
import generateUID from '../../../generateUID'
import removeSuggestedAction from '../../../safeMutations/removeSuggestedAction'
import {setAuthCookie} from '../../../utils/authCookie'
import {getUserId} from '../../../utils/authorization'
import getSessionStartedAt from '../../../utils/getSessionStartedAt'
import publish from '../../../utils/publish'
import addOrgValidation from '../../mutations/helpers/addOrgValidation'
import createNewOrg from '../../mutations/helpers/createNewOrg'
import createTeamAndLeader from '../../mutations/helpers/createTeamAndLeader'
import {assertInviteeCount, inviteToNewTeam} from '../../mutations/helpers/inviteToTeamHelper'
import {MutationResolvers} from '../resolverTypes'

const addOrg: MutationResolvers['addOrg'] = async (_source, args, context) => {
  const {invitees} = args
  const {authToken, dataLoader, socketId: mutatorId} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  // AUTH
  const viewerId = getUserId(authToken)

  // VALIDATION
  if (invitees) assertInviteeCount(invitees)
  const {
    data: {newTeam, orgName},
    errors
  } = addOrgValidation()(args) as any
  if (Object.keys(errors).length) {
    throw new GraphQLError('Failed input validation', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const viewer = await dataLoader.get('users').load(viewerId)
  if (!viewer) {
    throw new GraphQLError('Authorization error', {extensions: {code: 'FORBIDDEN'}})
  }

  // RESOLUTION
  const orgId = generateUID()
  const teamId = generateUID()
  const {email} = viewer
  await createNewOrg(orgId, orgName, viewerId, email, dataLoader)
  await createTeamAndLeader(
    viewer,
    {id: teamId, orgId, isOnboardTeam: false, ...newTeam},
    dataLoader
  )

  const {tms} = authToken
  // MUTATIVE
  tms.push(teamId)
  const nextAuthToken = new AuthToken({
    tms,
    sub: viewerId,
    rol: authToken.rol,
    exp: authToken.exp,
    act: authToken.act,
    aud: authToken.aud,
    scope: authToken.scope,
    auth_time: getSessionStartedAt(authToken)
  })
  context.authToken = nextAuthToken
  if (context.request) {
    setAuthCookie(context, nextAuthToken)
  }
  publish(SubscriptionChannel.NOTIFICATION, viewerId, 'AuthTokenPayload', {
    tms
  })

  const teamMemberId = toTeamMemberId(teamId, viewerId)
  const removedSuggestedActionId = await removeSuggestedAction(viewerId, 'createNewTeam')
  const data = {
    orgId,
    teamId,
    teamMemberId,
    removedSuggestedActionId
  }
  publish(SubscriptionChannel.NOTIFICATION, viewerId, 'AddOrgPayload', data, subOptions)

  const inviteResults = await inviteToNewTeam(invitees, teamId, context)
  return {...data, invitees: inviteResults}
}

export default addOrg
