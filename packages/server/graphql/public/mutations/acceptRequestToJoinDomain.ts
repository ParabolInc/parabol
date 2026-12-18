import {GraphQLError} from 'graphql'
import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import {InvoiceItemType, SubscriptionChannel} from 'parabol-client/types/constEnums'
import toTeamMemberId from 'parabol-client/utils/relay/toTeamMemberId'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import adjustUserCount from '../../../billing/helpers/adjustUserCount'
import publishUnreadCount from '../../../notifications/publishUnreadCount'
import getKysely from '../../../postgres/getKysely'
import {getUserById} from '../../../postgres/queries/getUsersByIds'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import RedisLock from '../../../utils/RedisLock'
import isValid from '../../isValid'
import type {MutationResolvers} from '../resolverTypes'

// TODO (EXPERIMENT: prompt-to-join-org): some parts are borrowed from acceptTeamInvitation, create generic functions
const acceptRequestToJoinDomain: MutationResolvers['acceptRequestToJoinDomain'] = async (
  _source,
  {requestId, teamIds},
  context
) => {
  const {authToken, dataLoader, socketId: mutatorId} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const viewerId = getUserId(authToken)
  const now = new Date()
  const pg = getKysely()

  const domainJoinRequestId = DomainJoinRequestId.split(requestId)
  // Fetch the request that is not expired
  const request = Number.isSafeInteger(domainJoinRequestId)
    ? await pg
        .selectFrom('DomainJoinRequest')
        .selectAll()
        .where('id', '=', domainJoinRequestId)
        .where('expiresAt', '>', now)
        .executeTakeFirst()
    : undefined

  if (!request) {
    throw new GraphQLError('Request expired', {extensions: {code: 'CONFLICT'}})
  }

  const {createdBy, domain} = request

  // Viewer must be a lead of the provided teamIds
  const [viewerTeamMembers, activeTeamIds] = await Promise.all([
    dataLoader.get('teamMembersByUserId').load(viewerId),
    dataLoader.get('teamIdsByUserId').load(viewerId)
  ])
  const validTeamMembers = viewerTeamMembers.filter(
    ({isLead, teamId}) => isLead && teamIds.includes(teamId) && activeTeamIds.includes(teamId)
  )

  if (!validTeamMembers.length) {
    throw new GraphQLError('Not a team leader', {extensions: {code: 'FORBIDDEN'}})
  }

  const validTeamIds = validTeamMembers.map(({teamId}) => teamId)

  if (context.resourceGrants) {
    const hasAccess = await Promise.all(
      validTeamIds.map((id) => context.resourceGrants!.hasTeam(id))
    )
    if (hasAccess.some((v) => !v)) {
      throw new GraphQLError('PAT does not grant access to this team', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  }

  // Provided request domain should match team's organizations activeDomain
  const leadTeams = (await dataLoader.get('teams').loadMany(validTeamIds)).filter(isValid)
  const orgIds = leadTeams.map((team) => team.orgId)
  const teamOrgs = (await dataLoader.get('organizations').loadMany(orgIds)).filter(isValid)

  const validOrgIds = teamOrgs.filter((org) => org.activeDomain === domain).map(({id}) => id)

  if (!validOrgIds.length) {
    throw new GraphQLError('Invalid organizations', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  const validTeams = leadTeams.filter((team) => validOrgIds.includes(team.orgId))

  if (!validTeams.length) {
    throw new GraphQLError('Invalid teams', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  // Avoid race conditions: we make changes based on the data fetched first, see insertNewTeamMember
  const ttl = 3000
  const redisLock = new RedisLock(`acceptRequestToJoinDomain:${request.id}`, ttl)
  const lockTTL = await redisLock.checkLock()
  if (lockTTL > 0) {
    throw new GraphQLError(`You already called this ${ttl - lockTTL}ms ago!`, {
      extensions: {code: 'TOO_MANY_REQUESTS'}
    })
  }

  const user = await getUserById(createdBy)
  if (!user) {
    throw new GraphQLError('User not found', {extensions: {code: 'NOT_FOUND'}})
  }

  const {id: userId} = user

  for (const validTeam of validTeams) {
    const {id: teamId, orgId} = validTeam
    const organizationUser = await dataLoader
      .get('organizationUsersByUserIdOrgId')
      .load({orgId, userId})

    if (!organizationUser) {
      // join the org before the team, otherwise a failure here leaves a TeamMember who passes
      // isTeamMember but fails isViewerOnOrg on every org-scoped field. See acceptTeamInvitation
      await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)
    }

    await pg
      .insertInto('TeamMember')
      .values({
        id: TeamMemberId.join(teamId, userId),
        teamId,
        userId,
        openDrawer: 'manageTeam'
      })
      .onConflict((oc) => oc.column('id').doUpdateSet({isNotRemoved: true, isLead: false}))
      .execute()
  }
  dataLoader.clearAll(['users', 'teamMembers'])
  await redisLock.unlock()

  // Send the new team member a welcome & a new token
  const tms = await dataLoader.get('teamIdsByUserId').load(userId)
  publish(SubscriptionChannel.NOTIFICATION, userId, 'AuthTokenPayload', {tms})
  publishUnreadCount([userId])

  validTeams.forEach((team) => {
    const {id: teamId} = team
    const teamMemberId = toTeamMemberId(teamId, userId)
    const data = {
      teamId,
      teamMemberId
    }

    // Tell the rest of the team about the new team member
    publish(SubscriptionChannel.TEAM, teamId, 'AcceptTeamInvitationPayload', data, subOptions)

    // Send individualized message to the user
    publish(
      SubscriptionChannel.NOTIFICATION,
      userId,
      'AcceptTeamInvitationPayload',
      data,
      subOptions
    )
  })

  return {viewerId, domainJoinRequestId: request.id}
}

export default acceptRequestToJoinDomain
