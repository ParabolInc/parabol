import isPostedChannel from '../../../notifications/isPostedChannel'
import type {OrganizationNotificationDefaultResolvers} from '../resolverTypes'

export type OrganizationNotificationDefaultSource = {
  userId: string
  orgId: string
}

const OrganizationNotificationDefault: OrganizationNotificationDefaultResolvers = {
  organization: ({orgId}, _args, {dataLoader}) => {
    return dataLoader.get('organizations').loadNonNull(orgId)
  },
  channels: async ({userId, orgId}, _args, {dataLoader}) => {
    const channels = await dataLoader.get('notificationChannelsByUserId').load(userId)
    return channels.filter((channel) => channel.orgId === orgId).filter(isPostedChannel)
  }
}

export default OrganizationNotificationDefault
