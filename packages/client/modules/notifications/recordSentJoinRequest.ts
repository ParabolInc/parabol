import type {RecordSourceSelectorProxy} from 'relay-runtime'

const recordSentJoinRequest = (store: RecordSourceSelectorProxy, notificationId: string) => {
  const notification = store.get(notificationId)
  if (!notification || notification.getLinkedRecord('domainJoinRequest')) return
  const sentJoinRequestId = `client:${notificationId}:sentJoinRequest`
  const sentJoinRequest =
    store.get(sentJoinRequestId) ?? store.create(sentJoinRequestId, 'DomainJoinRequest')
  sentJoinRequest.setValue(sentJoinRequestId, 'id')
  notification.setLinkedRecord(sentJoinRequest, 'domainJoinRequest')
}

export default recordSentJoinRequest
