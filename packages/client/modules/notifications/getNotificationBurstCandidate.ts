import type {getNotificationFacets_notification$data} from '../../__generated__/getNotificationFacets_notification.graphql'

export interface NotificationBurstCandidate {
  evictorId: string
  organizationId: string
  organizationName: string
  teamName: string
}

const getNotificationBurstCandidate = (
  notification: getNotificationFacets_notification$data
): NotificationBurstCandidate | null => {
  if (notification.__typename !== 'NotifyKickedOut') return null
  const {evictor, organization, team} = notification
  return {
    evictorId: evictor.id,
    organizationId: organization.id,
    organizationName: organization.name,
    teamName: team.name
  }
}

export default getNotificationBurstCandidate
