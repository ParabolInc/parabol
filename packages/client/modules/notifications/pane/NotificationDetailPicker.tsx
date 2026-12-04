import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationDetailPicker_notification$key} from '../../../__generated__/NotificationDetailPicker_notification.graphql'
import MeetingStageTimeLimitEndPane from './MeetingStageTimeLimitEndPane'
import NotificationGenericPane from './NotificationGenericPane'

interface Props {
  notification: NotificationDetailPicker_notification$key
}

const NotificationDetailPicker = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationDetailPicker_notification on Notification {
        ...MeetingStageTimeLimitEndPane_notification @alias
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {MeetingStageTimeLimitEndPane_notification: meetingStageTimeLimitEnd} = notification
  if (meetingStageTimeLimitEnd)
    return <MeetingStageTimeLimitEndPane notification={meetingStageTimeLimitEnd} />
  return <NotificationGenericPane notification={notification} />
}

export default NotificationDetailPicker
