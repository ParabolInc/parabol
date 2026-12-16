import {GraphQLError} from 'graphql'
import {InvoiceItemType} from 'parabol-client/types/constEnums'
import adjustUserCount from '../../../billing/helpers/adjustUserCount'
import getKysely from '../../../postgres/getKysely'
import safeArchiveEmptyStarterOrganization from '../../../safeMutations/safeArchiveEmptyStarterOrganization'
import type {DataLoaderWorker} from '../../graphql'
import isValid from '../../isValid'
import type {MutationResolvers} from '../resolverTypes'

const MAX_NUM_TEAMS = 40

const moveToOrg = async (
  team: {id: string; orgId: string},
  orgId: string,
  dataLoader: DataLoaderWorker
) => {
  const pg = getKysely()
  const {id: teamId, orgId: currentOrgId} = team
  const teamMembers = await dataLoader.get('teamMembersByTeamId').load(teamId)
  const teamMemberUserIds = teamMembers.map(({userId}) => userId)
  const orgUserKeys = teamMemberUserIds.map((userId) => ({userId, orgId}))
  const existingOrgUsers = (
    await dataLoader.get('organizationUsersByUserIdOrgId').loadMany(orgUserKeys)
  ).filter(isValid)
  const newToOrgUserIds = teamMemberUserIds.filter(
    (userId) => !existingOrgUsers.find((orgUser) => orgUser.userId === userId)
  )
  await pg
    .with('NotificationUpdate', (qb) =>
      qb
        .updateTable('Notification')
        .set({orgId})
        .where('teamId', '=', teamId)
        .where('orgId', 'is not', null)
    )
    .with('MeetingTemplateUpdate', (qb) =>
      qb.updateTable('MeetingTemplate').set({orgId}).where('orgId', '=', currentOrgId)
    )
    .updateTable('Team')
    .set({orgId})
    .where('id', '=', teamId)
    .execute()
  dataLoader.clearAll('teams')
  await safeArchiveEmptyStarterOrganization(currentOrgId, dataLoader)
  await Promise.all(
    newToOrgUserIds.map((newUserId) =>
      adjustUserCount(newUserId, orgId, InvoiceItemType.ADD_USER, dataLoader)
    )
  )
  const newUsers = (await dataLoader.get('users').loadMany(newToOrgUserIds)).filter(isValid)
  const inactiveUserIds = newUsers.filter((user) => user.inactive).map((user) => user!.id)
  inactiveUserIds.map((newInactiveUserId) =>
    adjustUserCount(newInactiveUserId, orgId, InvoiceItemType.AUTO_PAUSE_USER, dataLoader)
  )
  const inactiveAdded = inactiveUserIds.length
  const activeAdded = newToOrgUserIds.length - inactiveAdded
  return `${teamId}: ${inactiveAdded} inactive users and ${activeAdded} active users added to org ${orgId}`
}

const moveTeamToOrg: MutationResolvers['moveTeamToOrg'] = async (
  _source,
  {teamIds, orgId},
  {dataLoader}
) => {
  const uniqueTeamIds = [...new Set(teamIds)]
  if (uniqueTeamIds.length > MAX_NUM_TEAMS) {
    throw new GraphQLError(
      `Can only move ${MAX_NUM_TEAMS} teams at once. Please split team IDs into batches`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  const [org, loadedTeams] = await Promise.all([
    dataLoader.get('organizations').load(orgId),
    dataLoader.get('teams').loadMany(uniqueTeamIds)
  ])
  if (!org) throw new GraphQLError('Organization not found', {extensions: {code: 'NOT_FOUND'}})
  const teams = uniqueTeamIds.map((teamId, idx) => {
    const team = loadedTeams[idx]
    if (!team || team instanceof Error) {
      throw new GraphQLError(`Team ${teamId} not found`, {extensions: {code: 'NOT_FOUND'}})
    }
    if (team.orgId === orgId) {
      throw new GraphQLError(`Team ${teamId} is already on the organization`, {
        extensions: {code: 'CONFLICT'}
      })
    }
    return team
  })
  const moveSummaries: string[] = []
  for (const team of teams) {
    moveSummaries.push(await moveToOrg(team, orgId, dataLoader))
  }
  return moveSummaries.join('\n')
}

export default moveTeamToOrg
