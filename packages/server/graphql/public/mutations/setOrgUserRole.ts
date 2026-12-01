import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import generateUID from '../../../generateUID'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import getKysely from '../../../postgres/getKysely'
import {getUserId, isSuperUser} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const addNotifications = async (orgId: string, userId: string, mutatorId?: string) => {
  const promotionNotifications = await insertAndPublishNotifications(
    [{id: generateUID(), type: 'PROMOTE_TO_BILLING_LEADER', orgId, userId}],
    mutatorId
  )
  return promotionNotifications.map(({id}) => id)
}

const setOrgUserRole: MutationResolvers['setOrgUserRole'] = async (
  _source,
  {orgId, userId, role: roleToSet},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  const viewerId = getUserId(authToken)

  const orgUsers = await dataLoader.get('organizationUsersByOrgId').load(orgId)
  const organizationUser = orgUsers.find((orgUser) => orgUser.userId === userId)
  const viewerOrgUser = orgUsers.find((orgUser) => orgUser.userId === viewerId)
  if (!organizationUser) {
    throw new GraphQLError('Cannot find org user', {extensions: {code: 'NOT_FOUND'}})
  }

  if (
    roleToSet === 'ORG_ADMIN' || // promoting someone to ORG_ADMIN
    organizationUser.role === 'ORG_ADMIN' // the user is already an ORG_ADMIN so the mutation is intended to change their role
  ) {
    if (!isSuperUser(authToken) && viewerOrgUser?.role !== 'ORG_ADMIN') {
      throw new GraphQLError('Only super user or org admin can perform this action', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  }

  // if removing a role, make sure someone else has elevated permissions
  if (!roleToSet) {
    const leaders = orgUsers.filter(
      ({role}) => role && ['BILLING_LEADER', 'ORG_ADMIN'].includes(role)
    )
    const leaderCount = leaders.length
    if (leaderCount === 1) {
      throw new GraphQLError('Cannot remove permissions of the last leader', {
        extensions: {code: 'CONFLICT'}
      })
    }
  }

  // no change required
  const {id: organizationUserId} = organizationUser
  if (organizationUser.role === roleToSet) {
    return {
      orgId,
      organizationUserId,
      notificationIdsAdded: []
    }
  }
  await pg
    .updateTable('OrganizationUser')
    .set({role: roleToSet || null})
    .where('id', '=', organizationUserId)
    .execute()
  organizationUser.role = roleToSet || null

  // Don't add notification when promoting to org admin.
  const notificationIdsAdded =
    roleToSet === 'BILLING_LEADER' ? await addNotifications(orgId, userId, mutatorId) : []

  const data = {orgId, organizationUserId, notificationIdsAdded}
  publish(SubscriptionChannel.ORGANIZATION, orgId, 'SetOrgUserRolePayload', data, subOptions)
  return data
}

export default setOrgUserRole
