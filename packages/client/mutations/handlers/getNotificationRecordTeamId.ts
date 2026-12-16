import type {RecordProxy} from 'relay-runtime'

const getNotificationRecordTeamId = (notification: RecordProxy) => {
  const team =
    notification.getLinkedRecord('team') ??
    notification.getLinkedRecord('meeting')?.getLinkedRecord('team')
  const teamId = team?.getValue('id')
  return typeof teamId === 'string' ? teamId : null
}

export default getNotificationRecordTeamId
