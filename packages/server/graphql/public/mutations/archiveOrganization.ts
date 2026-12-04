import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import publishUnreadCount from '../../../notifications/publishUnreadCount'
import safeArchiveTeam from '../../../safeMutations/safeArchiveTeam'
import publish from '../../../utils/publish'
import {revalidateYjsConnections} from '../../../utils/tiptap/revalidateYjsConnections'
import isValid from '../../isValid'
import removeAllUsersFromOrg from '../../mutations/helpers/removeAllUsersFromOrg'
import type {MutationResolvers} from '../resolverTypes'

const archiveOrganization: MutationResolvers['archiveOrganization'] = async (
  _source,
  {orgId},
  {dataLoader, socketId: mutatorId}
) => {
  const operationId = dataLoader.share()
  const subOptions = {operationId, mutatorId}

  const organization = await dataLoader.get('organizations').load(orgId)
  if (!organization) {
    throw new GraphQLError('Organization not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const {tier} = organization
  if (tier !== 'starter') {
    throw new GraphQLError('You must first downgrade before archiving', {
      extensions: {code: 'CONFLICT'}
    })
  }

  // RESOLUTION
  const teams = await dataLoader.get('teamsByOrgIds').load(orgId)
  const teamIds = teams.map(({id}) => id)
  const teamArchiveResults = await Promise.all(
    teamIds.map((teamId) => safeArchiveTeam(teamId, dataLoader))
  )
  const allRemovedSuggestedActionIds = [] as string[]
  const allUserIds = [] as string[]

  teamArchiveResults.forEach(({team, users, removedSuggestedActionIds}) => {
    if (!team) return
    const userIds = users.filter(isValid).map(({id}) => id)
    allUserIds.push(...userIds)
    allRemovedSuggestedActionIds.push(...removedSuggestedActionIds)
  })

  const uniqueUserIds = Array.from(new Set(allUserIds))

  const removedUserIds = await removeAllUsersFromOrg(orgId)
  await revalidateYjsConnections({userIds: [...new Set([...uniqueUserIds, ...removedUserIds])]})

  const data = {
    orgId,
    teamIds,
    removedSuggestedActionIds: allRemovedSuggestedActionIds
  }
  publish(SubscriptionChannel.ORGANIZATION, orgId, 'ArchiveOrganizationPayload', data, subOptions)
  const users = await dataLoader.get('users').loadMany(uniqueUserIds)
  await Promise.all(
    users.filter(isValid).map(async (user) => {
      const tms = await dataLoader.get('teamIdsByUserId').load(user.id)
      publish(SubscriptionChannel.NOTIFICATION, user.id, 'AuthTokenPayload', {tms})
      publishUnreadCount([user.id])
    })
  )

  return data
}

export default archiveOrganization
