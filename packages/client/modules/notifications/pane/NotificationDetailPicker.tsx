import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationDetailPicker_notification$key} from '../../../__generated__/NotificationDetailPicker_notification.graphql'
import NotificationGenericPane from './NotificationGenericPane'

interface Props {
  notification: NotificationDetailPicker_notification$key
}

const NotificationDetailPicker = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationDetailPicker_notification on Notification {
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  return <NotificationGenericPane notification={notification} />
}

export default NotificationDetailPicker
