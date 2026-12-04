import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationDetailPicker_notification$key} from '../../../__generated__/NotificationDetailPicker_notification.graphql'
import type {NotificationDetailPicker_viewer$key} from '../../../__generated__/NotificationDetailPicker_viewer.graphql'
import MeetingStageTimeLimitEndPane from './MeetingStageTimeLimitEndPane'
import NotificationGenericPane from './NotificationGenericPane'
import TeamArchivedPane from './TeamArchivedPane'
import TeamHealthResponseDuePane from './TeamHealthResponseDuePane'

interface Props {
  notification: NotificationDetailPicker_notification$key
  viewer: NotificationDetailPicker_viewer$key
}

const NotificationDetailPicker = ({notification: notificationRef, viewer: viewerRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationDetailPicker_notification on Notification {
        ...MeetingStageTimeLimitEndPane_notification @alias
        ...TeamHealthResponseDuePane_notification @alias
        ...TeamArchivedPane_notification @alias
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const viewer = useFragment(
    graphql`
      fragment NotificationDetailPicker_viewer on User {
        ...TeamArchivedPane_viewer
      }
    `,
    viewerRef
  )
  const {
    MeetingStageTimeLimitEndPane_notification: meetingStageTimeLimitEnd,
    TeamHealthResponseDuePane_notification: teamHealthResponseDue,
    TeamArchivedPane_notification: teamArchived
  } = notification
  if (meetingStageTimeLimitEnd)
    return <MeetingStageTimeLimitEndPane notification={meetingStageTimeLimitEnd} />
  if (teamHealthResponseDue)
    return <TeamHealthResponseDuePane notification={teamHealthResponseDue} />
  if (teamArchived) return <TeamArchivedPane notification={teamArchived} viewer={viewer} />
  return <NotificationGenericPane notification={notification} />
}

export default NotificationDetailPicker
