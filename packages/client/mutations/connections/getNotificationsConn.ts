import {ConnectionHandler, type RecordProxy} from 'relay-runtime'

const notificationConnections = [
  {key: 'NotificationDropdown_notifications', edgeType: 'NotificationEdge'},
  {key: 'useInboxNotifications_notificationList', edgeType: 'NotificationListEdge'}
] as const

const getNotificationsConn = (viewer: RecordProxy) =>
  notificationConnections.flatMap(({key, edgeType}) => {
    const connection = ConnectionHandler.getConnection(viewer, key)
    return connection ? [{connection, edgeType}] : []
  })

export default getNotificationsConn
