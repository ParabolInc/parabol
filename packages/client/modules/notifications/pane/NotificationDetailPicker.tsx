import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationDetailPicker_notification$key} from '../../../__generated__/NotificationDetailPicker_notification.graphql'
import MeetingStageTimeLimitEndPane from './MeetingStageTimeLimitEndPane'
import NotificationGenericPane from './NotificationGenericPane'
import TeamHealthResponseDuePane from './TeamHealthResponseDuePane'

interface Props {
  notification: NotificationDetailPicker_notification$key
}

const NotificationDetailPicker = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationDetailPicker_notification on Notification {
        ...MeetingStageTimeLimitEndPane_notification @alias
        ...TeamHealthResponseDuePane_notification @alias
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {
    MeetingStageTimeLimitEndPane_notification: meetingStageTimeLimitEnd,
    TeamHealthResponseDuePane_notification: teamHealthResponseDue
  } = notification
  if (meetingStageTimeLimitEnd)
    return <MeetingStageTimeLimitEndPane notification={meetingStageTimeLimitEnd} />
  if (teamHealthResponseDue)
    return <TeamHealthResponseDuePane notification={teamHealthResponseDue} />
  return <NotificationGenericPane notification={notification} />
}

export default NotificationDetailPicker
