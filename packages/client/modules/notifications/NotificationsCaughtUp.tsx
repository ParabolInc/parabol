import type {useIsActivitiesEnabled_viewer$key} from '../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import GoToMeetingsButton from './GoToMeetingsButton'
import NotificationsEmptyPane from './NotificationsEmptyPane'

interface Props {
  viewerRef: useIsActivitiesEnabled_viewer$key
}

const NotificationsCaughtUp = ({viewerRef}: Props) => (
  <NotificationsEmptyPane
    title='You’re all caught up'
    message='Nothing new since you last looked. Pick anything on the left to see it again.'
  >
    <GoToMeetingsButton viewerRef={viewerRef} className='mt-4' />
  </NotificationsEmptyPane>
)

export default NotificationsCaughtUp
