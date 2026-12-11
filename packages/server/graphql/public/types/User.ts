import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import ms from 'ms'
import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import MeetingSeriesId from 'parabol-client/shared/gqlIds/MeetingSeriesId'
import isTaskPrivate from 'parabol-client/utils/isTaskPrivate'
import {isNotNull} from 'parabol-client/utils/predicates'
import toTeamMemberId from 'parabol-client/utils/relay/toTeamMemberId'
import sortByTier from 'parabol-client/utils/sortByTier'
import {
  AUTO_GROUPING_THRESHOLD,
  MAX_REDUCTION_PERCENTAGE,
  MAX_RESULT_GROUP_SIZE
} from '../../../../client/utils/constants'
import groupReflections from '../../../../client/utils/smartGroup/groupReflections'
import {
  activeEmbeddingDefinition,
  activeEmbeddingModelId
} from '../../../../embedder/activeEmbeddingModel'
import {getEmbeddingsTableName} from '../../../../embedder/getEmbeddingsTableName'
import {numberVectorToString} from '../../../../embedder/indexing/numberVectorToString'
import type MeetingTemplate from '../../../database/types/MeetingTemplate'
import getUnreadNotificationCount from '../../../notifications/getUnreadNotificationCount'
import {validateOAuthAuthorizationRequest} from '../../../oauth2/validateOAuthAuthorizationRequest'
import getKysely from '../../../postgres/getKysely'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import getVisibleNotification from '../../../postgres/queries/getVisibleNotification'
import {
  selectNewMeetings,
  selectNotifications,
  selectPersonalAccessToken,
  selectTasks
} from '../../../postgres/select'
import type {Integrationproviderserviceenum, Oauthscopeenum} from '../../../postgres/types/pg'
import getViewerSupportThreads from '../../../support/getViewerSupportThreads'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId, isSuperUser, isTeamMember} from '../../../utils/authorization'
import type {FeatureFlagName} from '../../../utils/featureFlags'
import getDomainFromEmail from '../../../utils/getDomainFromEmail'
import getMonthlyStreak from '../../../utils/getMonthlyStreak'
import getSAMLURLFromEmail from '../../../utils/getSAMLURLFromEmail'
import getUserDetail from '../../../utils/getUserDetail'
import {getUserSocketCount} from '../../../utils/getUserSocketCount'
import isDomainJoinRequestExpired from '../../../utils/isDomainJoinRequestExpired'
import logError from '../../../utils/logError'
import getWhatsNewForUser from '../../../whatsNew/getWhatsNewForUser'
import errorFilter from '../../errorFilter'
import type {DataLoaderWorker} from '../../graphql'
import isValid from '../../isValid'
import canReadMeetingSeries from '../../mutations/helpers/canReadMeetingSeries'
import {getUserQueryJobData, publishToEmbedder} from '../../mutations/helpers/publishToEmbedder'
import connectionFromTasks from '../../queries/helpers/connectionFromTasks'
import connectionFromTemplateArray from '../../queries/helpers/connectionFromTemplateArray'
import {aiPrompts} from '../fields/aiPrompts'
import {history} from '../fields/history'
import {historyPages} from '../fields/historyPages'
import {historyTeams} from '../fields/historyTeams'
import {historyTimelineEvent} from '../fields/historyTimelineEvent'
import {invoices} from '../fields/invoices'
import {notificationList} from '../fields/notificationList'
import {pageInsights} from '../fields/pageInsights'
import {pages} from '../fields/pages'
import {search} from '../fields/search'
import type {ResourceGrants} from '../ResourceGrants'
import type {ReqResolvers} from './ReqResolvers'

const TEMPLATE_SEARCH_LIMIT = 12

const getValidUserIds = async (
  userIds: null | string[] | undefined,
  viewerId: string,
  validTeamIds: string[],
  dataLoader: DataLoaderWorker
) => {
  if (!userIds) return null
  if (userIds.length === 1 && userIds[0] === viewerId) return userIds
  // NOTE: this will filter out ex-teammembers. if that's a problem, we should use a different dataloader
  const teamMembersByUserIds = (
    await dataLoader.get('teamMembersByUserId').loadMany(userIds as string[])
  ).filter(errorFilter)
  const teamMembersOnValidTeams = teamMembersByUserIds
    .flat()
    .filter((teamMember) => validTeamIds.includes(teamMember.teamId))
  const teamMemberUserIds = new Set(
    teamMembersOnValidTeams.map(({userId}: {userId: string}) => userId)
  )
  return userIds.filter((userId) => teamMemberUserIds.has(userId))
}

const filterGrantedOrgIds = async (orgIds: string[], resourceGrants?: ResourceGrants) => {
  if (!resourceGrants) return orgIds
  const isOrgGranted = await Promise.all(orgIds.map((orgId) => resourceGrants.hasOrg(orgId)))
  return orgIds.filter((_, idx) => isOrgGranted[idx])
}

// Mattermost and Microsoft Teams connect by webhook, which a team sets up for itself
const LOGIN_SERVICES = Object.keys({
  azureDevOps: true,
  clickup: true,
  gcal: true,
  github: true,
  gitlab: true,
  gmeet: true,
  jira: true,
  jiraServer: true,
  linear: true,
  zoom: true
} satisfies Record<
  Exclude<Integrationproviderserviceenum, 'mattermost' | 'msTeams'>,
  true
>) as Exclude<Integrationproviderserviceenum, 'mattermost' | 'msTeams'>[]

const User: ReqResolvers<'User'> = {
  organization: async (_source, {orgId}, {dataLoader}) => {
    return (await dataLoader.get('organizations').load(orgId)) ?? null
  },
  invoices,
  freeCustomRetroTemplatesRemaining: ({id: userId}, _args, {dataLoader}) =>
    getUserDetail(userId, 'freeCustomRetroTemplatesRemaining', dataLoader),
  freeCustomPokerTemplatesRemaining: ({id: userId}, _args, {dataLoader}) =>
    getUserDetail(userId, 'freeCustomPokerTemplatesRemaining', dataLoader),
  freeCustomStandupTemplatesRemaining: ({id: userId}, _args, {dataLoader}) =>
    getUserDetail(userId, 'freeCustomStandupTemplatesRemaining', dataLoader),
  archivedTasks: async (_source, {first, after, teamId}, {authToken}) => {
    const userId = getUserId(authToken)
    const tasks = await selectTasks()
      .where('teamId', '=', teamId)
      .$if(!!after, (qb) => qb.where('updatedAt', '<=', after!))
      .where(sql<boolean>`'archived' = ANY(tags)`)
      .where(({eb, or}) => or([sql<boolean>`'private' != ALL(tags)`, eb('userId', '=', userId)]))
      .orderBy('updatedAt', 'desc')
      .limit(first + 1)
      .execute()

    const nodes = tasks.slice(0, first)
    const edges = nodes.map((node) => ({
      cursor: node.updatedAt,
      node
    }))
    const firstEdge = edges[0]
    return {
      edges,
      pageInfo: {
        startCursor: firstEdge && firstEdge.cursor,
        endCursor: firstEdge ? edges[edges.length - 1]!.cursor : new Date(),
        hasNextPage: tasks.length > nodes.length,
        hasPreviousPage: false
      }
    }
  },
  archivedTasksCount: async (_source, {teamId}, {authToken}) => {
    const pg = getKysely()
    const userId = getUserId(authToken)
    const taskCount = await pg
      .selectFrom('Task')
      .select(({fn}) => fn.count('id').as('count'))
      .where('teamId', '=', teamId)
      .where(sql<boolean>`'archived' = ANY(tags)`)
      .where(({eb, or}) => or([sql<boolean>`'private' != ALL(tags)`, eb('userId', '=', userId)]))
      .executeTakeFirstOrThrow()
    return Number(taskCount.count)
  },
  meeting: async (_source, {meetingId}, {dataLoader}) => {
    return (await dataLoader.get('newMeetings').load(meetingId)) ?? null
  },
  meetingSeries: async (_source, {meetingSeriesId}, {authToken, dataLoader, resourceGrants}) => {
    const numericId = MeetingSeriesId.split(meetingSeriesId)
    if (!Number.isFinite(numericId)) return null
    const meetingSeries = await dataLoader.get('meetingSeries').load(numericId)
    if (!meetingSeries) return null
    const isReadable = await canReadMeetingSeries(
      meetingSeries,
      authToken,
      dataLoader,
      resourceGrants
    )
    return isReadable ? meetingSeries : null
  },
  meetings: async (
    _source,
    {after, first, teamIds, meetingTypes, before},
    {authToken, dataLoader, resourceGrants}
  ) => {
    const viewerId = getUserId(authToken)
    let validTeamIds: string[] = teamIds ?? []
    if (!teamIds || authToken.rol !== 'su') {
      const teamMembers = await dataLoader.get('teamMembersByUserId').load(viewerId)
      const allTeamIds = teamMembers.map(({teamId}) => teamId)
      validTeamIds = teamIds ? teamIds.filter((teamId) => allTeamIds.includes(teamId)) : allTeamIds
    }
    if (resourceGrants) {
      const grantChecks = await Promise.all(validTeamIds.map((id) => resourceGrants.hasTeam(id)))
      validTeamIds = validTeamIds.filter((_, i) => grantChecks[i])
    }
    if (validTeamIds.length < 1) {
      return {
        edges: [],
        pageInfo: {hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null}
      }
    }
    if (meetingTypes.length < 1) {
      throw new GraphQLError('Must provide at least 1 meetingType', {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }

    const nodes = await selectNewMeetings()
      .where('teamId', 'in', validTeamIds)
      .where('meetingType', 'in', meetingTypes)
      .$if<{}>(!!after, (qb) => qb.where('createdAt', '>=', after!))
      .$if<{}>(!!before, (qb) => qb.where('createdAt', '<=', before!))
      .orderBy('createdAt', 'desc')
      .limit(first + 1)
      .execute()
    return {
      edges: nodes.map((node) => ({node, cursor: node.createdAt})).slice(0, first),
      pageInfo: {
        hasNextPage: nodes.length > first,
        hasPreviousPage: false,
        startCursor: nodes.at(0)?.createdAt ?? null,
        endCursor: nodes.at(-1)?.createdAt ?? null
      }
    }
  },
  notificationList,
  history,
  historyPages,
  historyTeams,
  timelineEvent: historyTimelineEvent,
  unreadNotificationCount: (_source, _args, {authToken, dataLoader}) =>
    getUnreadNotificationCount(
      getUserId(authToken),
      authToken.tms,
      dataLoader,
      authToken.aud === 'action'
    ),
  notification: (_source, {id}, {authToken}) =>
    getVisibleNotification(id, getUserId(authToken), authToken.tms),
  notifications: async (_source, {first, after, types}, {authToken}) => {
    const userId = getUserId(authToken)
    const hasTypes = types ? types.length > 0 : false
    // TODO consider moving the requestedFields to all queries
    const nodesPlus1 = await selectNotifications()
      .where('userId', '=', userId)
      .where(isNotificationVisible(authToken.tms))
      .$if(hasTypes, (qb) => qb.where('type', 'in', types!))
      .$if(!!after, (qb) => qb.where('createdAt', '<', after!))
      .orderBy('createdAt', 'desc')
      .limit(first + 1)
      .execute()

    const nodes = nodesPlus1.slice(0, first)
    const edges = nodes.map((node) => ({
      cursor: node.createdAt,
      node
    }))
    const lastEdge = edges[edges.length - 1]
    return {
      edges,
      pageInfo: {
        endCursor: lastEdge?.cursor,
        hasNextPage: nodesPlus1.length > first,
        hasPreviousPage: false
      }
    }
  },
  whatsNew: ({id: userId}, _args, {dataLoader}) => getWhatsNewForUser(userId, dataLoader),
  tasks: async (
    _source,
    {first, after, userIds, teamIds, archived, statusFilters, filterQuery, includeUnassigned},
    {authToken, dataLoader, resourceGrants}
  ) => {
    // AUTH
    const viewerId = getUserId(authToken)
    // VALIDATE
    if ((teamIds && teamIds.length > 100) || (userIds && userIds.length > 100)) {
      throw new GraphQLError('Filter tasks by at most 100 teams and 100 users', {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
    // common queries
    // - give me all the tasks for a particular team (users: all, team: abc)
    // - give me all the tasks for a particular user (users: 123, team: all)
    // - give me all the tasks for a number of teams (users: all, team: [abc, def])
    // - give me all the tasks for a number of users (users: [123, 456], team: all)
    // - give me all the tasks for a set of users & teams (users: [123, 456], team: [abc, def])
    // - give me all the tasks for all the users on all the teams (users: all, team: all)

    // if archived is true & no userId filter is provided, it should include tasks for ex-team members
    // under no condition should it show tasks for archived teams
    const accessibleTeamIds = authToken.tms
    let validTeamIds = teamIds
      ? teamIds.filter((teamId: string) => accessibleTeamIds.includes(teamId))
      : accessibleTeamIds
    if (resourceGrants) {
      const grantChecks = await Promise.all(validTeamIds.map((id) => resourceGrants.hasTeam(id)))
      validTeamIds = validTeamIds.filter((_, i) => grantChecks[i])
    }
    const validUserIds = (await getValidUserIds(userIds, viewerId, validTeamIds, dataLoader)) ?? []
    // RESOLUTION
    const tasks = await dataLoader.get('userTasks').load({
      first,
      after,
      userIds: validUserIds,
      teamIds: validTeamIds,
      archived,
      statusFilters,
      filterQuery,
      includeUnassigned
    })
    const filteredTasks = tasks.filter((task) => {
      if (isTaskPrivate(task.tags) && task.userId !== viewerId) return false
      return true
    })
    return connectionFromTasks(filteredTasks, first)
  },
  team: async (_source, {teamId}, {dataLoader}) => {
    return (await dataLoader.get('teams').load(teamId)) ?? null
  },
  createdAt: ({createdAt}) => createdAt || new Date('2016-06-01'),

  isAnyBillingLeader: async ({id: userId}, _args, {dataLoader}) => {
    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    return organizationUsers.some(
      (organizationUser) =>
        organizationUser.role === 'BILLING_LEADER' || organizationUser.role === 'ORG_ADMIN'
    )
  },

  sendSummaryEmail: async ({id: userId}, _args, {dataLoader}) => {
    const ways = await dataLoader
      .get('notificationWays')
      .load({userId, teamId: null, event: 'meetingEnd'})
    return ways.includes('email')
  },
  sendPageInvitationEmail: async ({id: userId}, _args, {dataLoader}) => {
    const ways = await dataLoader
      .get('notificationWays')
      .load({userId, teamId: null, event: 'PAGE_SHARED'})
    return ways.includes('email')
  },
  integrations: ({id: userId}, _args, {dataLoader}) => {
    return dataLoader.get('integrationsByUserId').load(userId)
  },
  notificationSettings: ({id: userId}) => ({userId}),
  integrationProviders: async ({id: userId}, _args, {authToken, dataLoader}) => {
    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    const orgIds = organizationUsers.map(({orgId}) => orgId)
    const providersByService = await Promise.all(
      LOGIN_SERVICES.map((service) =>
        dataLoader.get('sharedIntegrationProviders').load({service, orgIds, teamIds: authToken.tms})
      )
    )
    return providersByService
      .flat()
      .filter(({authStrategy}) => authStrategy !== 'webhook' && authStrategy !== 'sharedSecret')
  },
  isConnected: async ({id: userId, isConnected}: {isConnected?: boolean; id: string}) => {
    // isConnected is provided when the socket connects/disconnects
    if (typeof isConnected === 'boolean') return isConnected
    const socketCount = await getUserSocketCount(userId)
    return Number(socketCount) > 0
  },

  isRemoved: ({isRemoved}) => !!isRemoved,

  isWatched: ({isWatched}) => !!isWatched,

  lastMetAt: async ({id: userId}, _args, {dataLoader}) => {
    const meetingMembers = await dataLoader.get('meetingMembersByUserId').load(userId)
    const lastMetAt = Math.max(0, ...meetingMembers.map(({updatedAt}) => updatedAt.getTime()))
    return lastMetAt ? new Date(lastMetAt) : null
  },

  meetingCount: async ({id: userId}, _args, {dataLoader}) => {
    const meetingMembers = await dataLoader.get('meetingMembersByUserId').load(userId)
    return meetingMembers.length
  },

  monthlyStreakMax: async ({id: userId}, _args, {dataLoader}) => {
    const meetingMembers = await dataLoader.get('meetingMembersByUserId').load(userId)
    const meetingDates = meetingMembers
      .map(({updatedAt}) => updatedAt.getTime())
      .sort((a, b) => (a < b ? 1 : -1))

    return getMonthlyStreak(meetingDates)
  },

  monthlyStreakCurrent: async ({id: userId}, _args, {dataLoader}) => {
    const meetingMembers = await dataLoader.get('meetingMembersByUserId').load(userId)
    const meetingDates = meetingMembers
      .map(({updatedAt}) => updatedAt.getTime())
      .sort((a, b) => (a < b ? 1 : -1))
    return getMonthlyStreak(meetingDates, true)
  },

  suggestedActions: async ({id: userId}, _args, {dataLoader, authToken}) => {
    const viewerId = getUserId(authToken)
    if (viewerId !== userId) return []
    const suggestedActions = await dataLoader.get('suggestedActionsByUserId').load(userId)
    suggestedActions.sort((a, b) => (a.priority! < b.priority! ? -1 : 1))
    return suggestedActions
  },

  timeline: async (
    {id},
    {after, first, teamIds, eventTypes, archived},
    {authToken, dataLoader, resourceGrants}
  ) => {
    const viewerId = getUserId(authToken)

    // VALIDATE
    if (teamIds && teamIds.length > 100) {
      throw new GraphQLError('Filter the timeline by at most 100 teams', {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
    const userTeamMembers = await dataLoader.get('teamMembersByUserId').load(viewerId)
    const accessibleTeamIds = userTeamMembers.map(({teamId}) => teamId)
    let validTeamIds = teamIds
      ? teamIds.filter((teamId: string) => accessibleTeamIds.includes(teamId))
      : accessibleTeamIds
    if (resourceGrants) {
      const grantChecks = await Promise.all(validTeamIds.map((id) => resourceGrants.hasTeam(id)))
      validTeamIds = validTeamIds.filter((_, i) => grantChecks[i])
    }
    if (validTeamIds.length === 0)
      return {
        error: 'No teams',
        pageInfo: {hasNextPage: false, hasPreviousPage: false},
        edges: []
      }

    if (viewerId !== id && !isSuperUser(authToken))
      return {
        error: 'Not user',
        pageInfo: {hasNextPage: false, hasPreviousPage: false},
        edges: []
      }
    const dbAfter = after ? new Date(after) : new Date('3000-01-01')
    const minVal = new Date(0)

    const pg = getKysely()
    const hasEventTypes = eventTypes ? eventTypes.length > 0 : false
    const events = await pg
      .selectFrom('TimelineEvent')
      .selectAll()
      .where('userId', '=', viewerId)
      .where((eb) => eb.between('createdAt', minVal, dbAfter))
      .where('isActive', '=', !archived)
      .where('teamId', 'in', validTeamIds)
      .$if(hasEventTypes, (db) => db.where('type', 'in', eventTypes!))
      .orderBy('createdAt', 'desc')
      .limit(first + 1)
      .execute()
    const edges = events.slice(0, first).map((node) => ({
      cursor: node.createdAt,
      node
    }))
    const [firstEdge] = edges
    return {
      // FIXME orgId can be null sometimes
      edges: edges as any,
      pageInfo: {
        startCursor: firstEdge ? firstEdge.cursor : null,
        // FIXME: the PageInfo type should be a GraphQLISO8601 type, but fixing that requires more work
        // because the type is shared all over so we'll have to verify that the change doesn't break anything
        endCursor: firstEdge ? (new Date(edges[edges.length - 1]!.cursor).toJSON() as any) : null,
        hasNextPage: events.length > edges.length,
        hasPreviousPage: false
      }
    }
  },

  discussion: async (_source, {id}, {dataLoader}) => {
    return (await dataLoader.get('discussions').load(id)) ?? null
  },

  newFeature: ({newFeatureId}, _args, {dataLoader}) => {
    return newFeatureId ? dataLoader.get('newFeatures').loadNonNull(newFeatureId) : null
  },

  meetingMember: async ({id: userId}, {meetingId}, {dataLoader}) => {
    const meetingMemberId = toTeamMemberId(meetingId, userId)
    return meetingId ? dataLoader.get('meetingMembers').loadNonNull(meetingMemberId) : null
  },

  organizationUser: async ({id: userId}, {orgId}, {dataLoader}) => {
    return (await dataLoader.get('organizationUsersByUserIdOrgId').load({userId, orgId})) ?? null
  },

  organizationUsers: async ({id: userId}, _args, {authToken, dataLoader, resourceGrants}) => {
    const viewerId = getUserId(authToken)
    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    organizationUsers.sort((a, b) => (a.orgId > b.orgId ? 1 : -1))
    let visibleOrgUsers = organizationUsers
    if (viewerId !== userId && !isSuperUser(authToken)) {
      const viewerOrganizationUsers = await dataLoader
        .get('organizationUsersByUserId')
        .load(viewerId)
      const viewerOrgIds = new Set(viewerOrganizationUsers.map(({orgId}) => orgId))
      visibleOrgUsers = organizationUsers.filter(({orgId}) => viewerOrgIds.has(orgId))
    }
    if (resourceGrants) {
      const grantChecks = await Promise.all(
        visibleOrgUsers.map(({orgId}) => resourceGrants.hasOrg(orgId))
      )
      visibleOrgUsers = visibleOrgUsers.filter((_, i) => grantChecks[i])
    }
    return visibleOrgUsers
  },

  organizations: async ({id: userId}, _args, {authToken, dataLoader, resourceGrants}) => {
    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    const orgIds = organizationUsers.map(({orgId}) => orgId)
    const organizations = (await dataLoader.get('organizations').loadMany(orgIds)).filter(isValid)
    const sortedOrgs = sortByTier(organizations)
    const viewerId = getUserId(authToken)
    let visibleOrgs = sortedOrgs
    if (viewerId !== userId && !isSuperUser(authToken)) {
      const viewerOrganizationUsers = await dataLoader
        .get('organizationUsersByUserId')
        .load(viewerId)
      const viewerOrgIds = new Set(viewerOrganizationUsers.map(({orgId}) => orgId))
      visibleOrgs = sortedOrgs.filter(({id}) => viewerOrgIds.has(id))
    }
    if (!resourceGrants) return visibleOrgs
    const grantChecks = await Promise.all(visibleOrgs.map(({id}) => resourceGrants.hasOrg(id)))
    return visibleOrgs.filter((_, i) => grantChecks[i])
  },

  overLimitCopy: async ({id: userId, overLimitCopy}, _args, {dataLoader}) => {
    const highestTier = await dataLoader.get('highestTierForUserId').load(userId)
    if (highestTier !== 'starter') return null
    return overLimitCopy
  },

  similarReflectionGroups: async (
    _source,
    {reflectionGroupId, searchQuery: rawSearchQuery},
    {dataLoader}
  ) => {
    const searchQuery = rawSearchQuery.toLowerCase().trim()
    const {meetingId} = await dataLoader.get('retroReflectionGroups').loadNonNull(reflectionGroupId)
    const reflections = await dataLoader.get('retroReflectionsByMeetingId').load(meetingId)

    if (searchQuery !== '') {
      const matchedReflections = reflections.filter(({plaintextContent}) =>
        plaintextContent.toLowerCase().includes(searchQuery)
      )
      const relatedReflections = matchedReflections.filter(
        ({reflectionGroupId: groupId}) => groupId !== reflectionGroupId
      )
      const relatedGroupIds = [
        ...new Set(relatedReflections.map(({reflectionGroupId}) => reflectionGroupId))
      ].slice(0, MAX_RESULT_GROUP_SIZE)
      return (await dataLoader.get('retroReflectionGroups').loadMany(relatedGroupIds)).filter(
        isValid
      )
    }

    const reflectionsCount = reflections.length
    const spotlightResultGroupSize = Math.min(reflectionsCount - 1, MAX_RESULT_GROUP_SIZE)
    let currentResultGroupIds = new Set<string>()
    let currentThresh: number | null = AUTO_GROUPING_THRESHOLD
    while (currentThresh) {
      const nextResultGroupIds = new Set<string>()
      const res = groupReflections(reflections, {
        groupingThreshold: currentThresh,
        maxGroupSize: reflectionsCount,
        maxReductionPercent: MAX_REDUCTION_PERCENTAGE
      })
      const {groupedReflectionsRes} = res
      const nextThresh = res.nextThresh as number | null
      const spotlightGroupedReflection = groupedReflectionsRes.find(
        (group) => group.oldReflectionGroupId === reflectionGroupId
      )
      if (!spotlightGroupedReflection) break
      for (const groupedReflectionRes of groupedReflectionsRes) {
        const {reflectionGroupId, oldReflectionGroupId} = groupedReflectionRes
        if (
          reflectionGroupId === spotlightGroupedReflection.reflectionGroupId &&
          oldReflectionGroupId !== spotlightGroupedReflection.oldReflectionGroupId
        ) {
          nextResultGroupIds.add(oldReflectionGroupId)
        }
        currentThresh = nextThresh
        if (nextResultGroupIds.size > spotlightResultGroupSize) {
          currentThresh = null
          break
        } else {
          currentResultGroupIds = nextResultGroupIds
          if (nextResultGroupIds.size === spotlightResultGroupSize) {
            currentThresh = null
            break
          }
        }
      }
    }
    return (
      await dataLoader.get('retroReflectionGroups').loadMany(Array.from(currentResultGroupIds))
    ).filter(isValid)
  },

  teamInvitation: async ({id: userId}, {meetingId, teamId: inTeamId}, {authToken, dataLoader}) => {
    if (!meetingId && !inTeamId) return {}
    const viewerId = getUserId(authToken)
    if (viewerId !== userId && !isSuperUser(authToken)) return {}
    const user = await dataLoader.get('users').loadNonNull(userId)
    const {email} = user
    let teamId = inTeamId
    if (!teamId && meetingId) {
      const meeting = await dataLoader.get('newMeetings').load(meetingId)
      if (!meeting) return {meetingId}
      teamId = meeting.teamId
    }
    // the same teams the auth token lists, so a page that checks the token can't send the viewer straight back
    const viewerTeamIds = await dataLoader.get('teamIdsByUserId').load(viewerId)
    if (teamId && viewerTeamIds.includes(teamId)) return {isOnTeam: true}
    const teamInvitations = teamId
      ? await dataLoader.get('teamInvitationsByTeamId').load(teamId)
      : null
    if (!teamInvitations) return {teamId, meetingId}
    const teamInvitation = teamInvitations.find((invitation) => invitation.email === email)
    return {teamInvitation, teamId, meetingId}
  },

  teams: async ({id: userId}, {includeArchived}, {authToken, dataLoader, resourceGrants}) => {
    const allTms = await dataLoader.get('teamIdsByUserId').load(userId)
    const activeTeamIds = isSuperUser(authToken)
      ? allTms
      : allTms.filter((teamId: string) => authToken.tms.includes(teamId))
    let teamIds = includeArchived
      ? (await dataLoader.get('teamMembersByUserId').load(userId)).map(({teamId}) => teamId)
      : activeTeamIds
    if (resourceGrants) {
      const grantChecks = await Promise.all(teamIds.map((id) => resourceGrants.hasTeam(id)))
      teamIds = teamIds.filter((_, i) => grantChecks[i])
    }
    const teams = (
      await Promise.all(
        teamIds.map((teamId) => dataLoader.get('teamsWithUserSort').load({teamId, userId}))
      )
    )
      .filter(isValid)
      .sort((a, b) => (a.sortOrder < b.sortOrder ? -1 : 1))
    return teams
  },

  teamMember: ({id}, {teamId, userId}, {dataLoader}) => {
    const teamMemberId = toTeamMemberId(teamId, userId || id)
    return dataLoader.get('teamMembers').loadNonNull(teamMemberId)
  },

  tms: async ({id: userId}, _args, {authToken, dataLoader, resourceGrants}) => {
    const viewerId = getUserId(authToken)
    const tms = await dataLoader.get('teamIdsByUserId').load(userId)
    return viewerId === userId && !resourceGrants
      ? tms
      : tms.filter((teamId: string) => authToken.tms.includes(teamId))
  },

  activity: async (_source, {activityId}, {dataLoader, authToken, resourceGrants}) => {
    const viewerId = getUserId(authToken)

    const activity = await dataLoader.get('meetingTemplates').load(activityId)
    if (authToken.rol !== 'su') {
      if (activity?.scope === 'TEAM' && !authToken.tms.includes(activity.teamId)) {
        return null
      }
      if (activity?.scope === 'ORGANIZATION') {
        const organizationUser = await dataLoader
          .get('organizationUsersByUserIdOrgId')
          .load({userId: viewerId, orgId: activity.orgId})
        if (!organizationUser) {
          return null
        }
        if (resourceGrants && !(await resourceGrants.hasOrg(activity.orgId))) return null
      }
    }
    return activity || null
  },
  canAccess: async (_source, {entity, id}, {authToken, dataLoader, resourceGrants}) => {
    const viewerId = getUserId(authToken)
    switch (entity) {
      case 'Team': {
        if (!isTeamMember(authToken, id)) return false
        if (resourceGrants && !(await resourceGrants.hasTeam(id))) return false
        return true
      }
      case 'Meeting': {
        const meeting = await dataLoader.get('newMeetings').load(id)
        if (!meeting) return false
        const {teamId} = meeting
        if (!isTeamMember(authToken, teamId)) return false
        if (resourceGrants && !(await resourceGrants.hasTeam(teamId))) return false
        return true
      }
      case 'Organization': {
        const organizationUser = await dataLoader
          .get('organizationUsersByUserIdOrgId')
          .load({userId: viewerId, orgId: id})
        if (!organizationUser) return false
        if (resourceGrants && !(await resourceGrants.hasOrg(id))) return false
        return true
      }
      default:
        return false
    }
  },
  company: async ({email}, _args, {dataLoader}) => {
    const domain = getDomainFromEmail(email)
    if (!domain || !(await dataLoader.get('isCompanyDomain').load(domain))) return null
    return {id: domain}
  },
  domains: async ({id: userId}, _args, {dataLoader, resourceGrants}) => {
    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    const orgIds = await filterGrantedOrgIds(
      organizationUsers.filter(({suggestedTier}) => suggestedTier).map(({orgId}) => orgId),
      resourceGrants
    )

    const organizations = await Promise.all(
      orgIds.map((orgId) => dataLoader.get('organizations').loadNonNull(orgId))
    )
    const approvedDomains = organizations.map(({activeDomain}) => activeDomain).filter(isNotNull)
    return [...new Set(approvedDomains)].map((id) => ({id}))
  },
  domainJoinRequest: async ({email}, {requestId}, {dataLoader}) => {
    const request = await dataLoader
      .get('domainJoinRequests')
      .load(DomainJoinRequestId.split(requestId))
    const domain = getDomainFromEmail(email)
    if (!request || domain !== request.domain || isDomainJoinRequestExpired(request)) {
      return null
    }
    return request
  },
  favoriteTemplates: async (
    {favoriteTemplateIds},
    _args,
    {authToken, dataLoader, resourceGrants}
  ) => {
    const templates = (
      await dataLoader.get('meetingTemplates').loadMany(favoriteTemplateIds)
    ).filter(isValid)
    const accessible = await Promise.all(
      templates.map(async (template) => {
        const {scope, teamId, orgId} = template
        if (scope === 'PUBLIC') return true
        if (scope === 'TEAM') return authToken.tms.includes(teamId)
        if (scope === 'ORGANIZATION') {
          const organizationUsers = await dataLoader
            .get('organizationUsersByUserId')
            .load(getUserId(authToken))
          if (!organizationUsers.some((ou) => ou.orgId === orgId)) return false
          return !resourceGrants || resourceGrants.hasOrg(orgId)
        }
        return false
      })
    )
    return templates.filter((_, i) => accessible[i])
  },
  featureFlag: async ({id: userId}, {featureName}, {dataLoader}) => {
    return await dataLoader
      .get('featureFlagByOwnerId')
      .load({ownerId: userId, featureName: featureName as FeatureFlagName})
  },
  availableTemplates: async (
    {id: userId},
    {first, after, type},
    {authToken, dataLoader, resourceGrants}
  ) => {
    const viewerId = getUserId(authToken)
    const allTms = await dataLoader.get('teamIdsByUserId').load(userId)
    const teamIds =
      (viewerId === userId && !resourceGrants) || isSuperUser(authToken)
        ? allTms
        : allTms.filter((teamId: string) => authToken.tms.includes(teamId))

    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(viewerId)
    const userOrgIds = await filterGrantedOrgIds(
      organizationUsers.map(({orgId}) => orgId),
      resourceGrants
    )
    const availableOrgIds = ['aGhostOrg', ...userOrgIds]
    const [parabolActivities, ...userActivities] = await Promise.all(
      availableOrgIds.map((orgId) => dataLoader.get('meetingTemplatesByOrgId').load(orgId))
    )
    const allUserActivities = userActivities.flat().filter((activity) => {
      return activity.scope !== 'TEAM' || teamIds.includes(activity.teamId)
    })

    if (parabolActivities!.length + allUserActivities.length > 1000) {
      logError(new Error('User.activities exceeds 1000 activities'), {
        userId,
        extras: {
          numActivities: parabolActivities!.length + allUserActivities.length
        }
      })
    }
    const getScore = (activity: MeetingTemplate, teamIds: string[]) => {
      const SEASONAL = 1 << 8 // put seasonal templates at the top
      const IS_STANDUP = 1 << 7 // prioritize standups but less than seasonal
      const ON_TEAM = 1 << 6 // then the viewer's teams' own templates
      const ON_ORG = 1 << 5 // then their orgs' templates
      // lastUsedAt counts every team's use, so for parabol templates it reads as popularity
      const USED_LAST_90 = 1 << 4 // then templates used within the last 90 days
      const IS_FREE = 1 << 3 // then free parabol templates
      const USED_LAST_30 = 1 << 2 // tiebreak on being used in last 30
      const {hideStartingAt, teamId, orgId, lastUsedAt, isFree} = activity
      const isStandup = activity.type === 'teamPrompt'
      const isSeasonal = !!hideStartingAt
      const isOnTeam = teamIds.includes(teamId)
      const isOnOrg = orgId !== 'aGhostOrg' && !isOnTeam
      const isUsedLast30 = lastUsedAt && lastUsedAt > new Date(Date.now() - ms('30d'))
      const isUsedLast90 = lastUsedAt && lastUsedAt > new Date(Date.now() - ms('90d'))
      let score = 0
      if (isStandup) score += IS_STANDUP
      if (isSeasonal) score += SEASONAL
      if (isUsedLast90) score += USED_LAST_90
      if (isOnTeam) score += ON_TEAM
      if (isOnOrg) score += ON_ORG
      if (isFree) score += IS_FREE
      if (isUsedLast30) score += USED_LAST_30

      return score
    }
    const allActivities = [...parabolActivities!, ...allUserActivities]
      .map((activity) => ({
        ...activity,
        sortOrder: getScore(activity, teamIds)
      }))
      .filter((activity) => !type || activity.type === type)
      .sort((a, b) => b.sortOrder - a.sortOrder)
    return connectionFromTemplateArray(allActivities, first, after)
  },
  templateSearch: async ({id: userId}, {search}, {authToken, dataLoader, resourceGrants}) => {
    if (!search) return []
    const viewerId = getUserId(authToken)
    const allTms = await dataLoader.get('teamIdsByUserId').load(userId)
    const teamIds =
      (viewerId === userId && !resourceGrants) || isSuperUser(authToken)
        ? allTms
        : allTms.filter((teamId: string) => authToken.tms.includes(teamId))

    const organizationUsers = await dataLoader.get('organizationUsersByUserId').load(viewerId)
    const userOrgIds = await filterGrantedOrgIds(
      organizationUsers.map(({orgId}) => orgId),
      resourceGrants
    )

    const allOrgTeams = (await dataLoader.get('teamsByOrgIds').loadMany(userOrgIds))
      .filter(isValid)
      .flat()
    // all team ids which could have accessible templates
    const allTeamIds = ['aGhostTeam', ...allOrgTeams.map(({id}) => id)]

    if (!activeEmbeddingDefinition) return []
    const {templateSearchFloor, templateSearchGap} = activeEmbeddingDefinition
    const vector = await publishToEmbedder({
      jobType: 'userQuery:start',
      data: getUserQueryJobData(search),
      userId,
      dataLoader
    })
    if (!vector || vector instanceof Error) return []

    const pg = getKysely()
    const tableName = getEmbeddingsTableName(activeEmbeddingModelId)
    const similarTemplates = await pg
      .with('Model', (qc) =>
        qc
          .selectFrom(tableName)
          .innerJoin(
            'EmbeddingsMetadata',
            'EmbeddingsMetadata.id',
            `${tableName}.embeddingsMetadataId`
          )
          .select([`${tableName}.id`, 'embeddingsMetadataId', 'embedding', 'refId'])
          .where('objectType', '=', 'meetingTemplate')
          .where('teamId', 'in', allTeamIds)
      )
      .with('CosineSimilarity', (pg) =>
        pg
          .selectFrom(['Model'])
          .select(({eb, val, parens, ref}) => [
            ref('Model.id').as('embeddingId'),
            ref('Model.embeddingsMetadataId').as('embeddingsMetadataId'),
            ref('Model.refId').as('refId'),
            eb(
              val(1),
              '-',
              parens('Model.embedding' as any, '<=>' as any, numberVectorToString(vector))
            ).as('similarity')
          ])
      )
      .selectFrom('CosineSimilarity')
      .select(({fn}) => ['refId', fn.max('similarity').as('similarity')])
      .where('similarity', '>=', templateSearchFloor)
      .groupBy('refId')
      .orderBy('similarity', 'desc')
      .execute()

    // TODO filter out seasonal templates
    const activities = await dataLoader
      .get('meetingTemplates')
      .loadMany(similarTemplates.map(({refId}) => refId))
    const accessibleMatches = similarTemplates.flatMap(({similarity}, idx) => {
      const activity = activities[idx]
      if (!isValid(activity)) return []
      if (activity.scope === 'TEAM' && !teamIds.includes(activity.teamId)) return []
      return [{activity, similarity}]
    })
    const floor = (accessibleMatches[0]?.similarity ?? 0) - templateSearchGap
    return accessibleMatches
      .filter(({similarity}) => similarity >= floor)
      .slice(0, TEMPLATE_SEARCH_LIMIT)
      .map(({activity}) => activity)
  },
  samlIdP: async ({email}, _args, {dataLoader}) => {
    return getSAMLURLFromEmail(email, dataLoader)
  },

  rasterPicture: async ({picture}) => {
    const rasterPicture =
      picture && picture.endsWith('.svg') ? picture.slice(0, -3) + 'png' : picture
    return rasterPicture
  },
  highestTier: async ({id: userId}, _args, {dataLoader}) => {
    const highestTier = await dataLoader.get('highestTierForUserId').load(userId)
    return highestTier
  },
  pageInsights,
  aiPrompts,
  pages,
  search,
  personalAccessTokens: async (_source, _args, {authToken}) => {
    const viewerId = getUserId(authToken)
    const tokens = await selectPersonalAccessToken().where('userId', '=', viewerId).execute()
    return tokens
  },
  oauthGrants: async ({id: userId}) => {
    return getKysely()
      .selectFrom('OAuthAPIGrant')
      .innerJoin('OAuthAPIProvider', 'OAuthAPIProvider.clientId', 'OAuthAPIGrant.clientId')
      .select([
        'OAuthAPIGrant.id',
        'OAuthAPIGrant.userId',
        'OAuthAPIProvider.name as appName',
        'OAuthAPIProvider.redirectUris',
        'OAuthAPIGrant.grantedOrgIds',
        'OAuthAPIGrant.grantedTeamIds',
        'OAuthAPIGrant.grantedPageIds',
        'OAuthAPIGrant.createdAt',
        'OAuthAPIGrant.lastUsedAt',
        sql<Oauthscopeenum[]>`to_json("OAuthAPIGrant"."scopes")`.as('scopes')
      ])
      .where('OAuthAPIGrant.userId', '=', userId)
      .orderBy('OAuthAPIGrant.createdAt', 'desc')
      .execute()
  },
  oauthAuthorizationRequest: async (_source, {request}) => {
    const authorization = await validateOAuthAuthorizationRequest(request)
    if ('error' in authorization) return null
    const {provider, scopes} = authorization
    return {name: provider.name, scopes, redirectUri: request.redirectUri}
  },
  supportThreads: async (_source, {status}, {authToken, dataLoader}) => {
    const viewerThreads = await getViewerSupportThreads(getUserId(authToken), dataLoader)
    return viewerThreads
      .map(({thread}) => thread)
      .filter((thread) => !status || thread.status === status)
  },
  supportThread: async (_source, {id}, {dataLoader}) => {
    const threadId = SupportThreadId.split(id)
    if (threadId === null) return null
    return (await dataLoader.get('supportThreads').load(threadId)) ?? null
  },
  supportInbox: () => ({})
}

export default User
