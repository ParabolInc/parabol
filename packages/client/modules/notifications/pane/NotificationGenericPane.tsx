import graphql from 'babel-plugin-relay/macro'
import type {ReactNode, RefObject} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationGenericPane_notification$key} from '../../../__generated__/NotificationGenericPane_notification.graphql'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import NotificationContentPicker from '../content/NotificationContentPicker'
import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationPaneAction from './NotificationPaneAction'
import NotificationPaneHeader from './NotificationPaneHeader'
import NotificationResolvedLine from './NotificationResolvedLine'
import paneActionsRowClassName from './paneActionsRowClassName'

interface Props {
  notification: NotificationGenericPane_notification$key
  place?: string | null
  mainAction?: ReactNode
  secondaryAction?: ReactNode
  children?: ReactNode
  burst?: NotificationBurst | null
  resolvedLineRef?: RefObject<HTMLDivElement | null>
}

const NotificationGenericPane = (props: Props) => {
  const {
    notification: notificationRef,
    place,
    mainAction,
    secondaryAction,
    children,
    burst,
    resolvedLineRef
  } = props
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
    <NotificationContentPicker notification={notification} burst={burst}>
      {(content) => {
        const paneMainAction = content.resolvedLabel
          ? null
          : mainAction === undefined
            ? content.action && (
                <NotificationPaneAction notificationId={id} action={content.action} />
              )
            : mainAction
        const headerContent = place === undefined ? content : {...content, place}
        return (
          <>
            {content.resolvedLabel && (
              <NotificationResolvedLine
                label={content.resolvedSentence ?? content.resolvedLabel}
                lineRef={resolvedLineRef}
              />
            )}
            <NotificationPaneHeader
              content={headerContent}
              createdAt={createdAt}
              now={Date.now()}
            />
            {(paneMainAction || secondaryAction) && (
              <div className={paneActionsRowClassName}>
                {paneMainAction}
                {secondaryAction}
              </div>
            )}
            {children}
          </>
        )
      }}
    </NotificationContentPicker>
  )
}

export default NotificationGenericPane
