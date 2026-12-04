import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationGenericPane_notification$key} from '../../../__generated__/NotificationGenericPane_notification.graphql'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import NotificationContentPicker from '../content/NotificationContentPicker'
import NotificationPaneAction from './NotificationPaneAction'
import NotificationPaneHeader from './NotificationPaneHeader'
import NotificationResolvedLine from './NotificationResolvedLine'

interface Props {
  notification: NotificationGenericPane_notification$key
}

const NotificationGenericPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationGenericPane_notification on Notification {
        id
        createdAt
        ...NotificationContentPicker_notification
      }
    `,
    notificationRef
  )
  useRefreshInterval(MIN)
  const {id, createdAt} = notification
  return (
    <NotificationContentPicker notification={notification}>
      {(content) => (
        <>
          {content.resolvedLabel && <NotificationResolvedLine label={content.resolvedLabel} />}
          <NotificationPaneHeader content={content} createdAt={createdAt} now={Date.now()} />
          {content.action && !content.resolvedLabel && (
            <div className='mt-4 flex flex-wrap gap-2 sidebar-left:pl-14'>
              <NotificationPaneAction notificationId={id} action={content.action} />
            </div>
          )}
        </>
      )}
    </NotificationContentPicker>
  )
}

export default NotificationGenericPane
