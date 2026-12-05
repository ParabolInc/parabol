import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessRequestedPane_notification$key} from '../../../__generated__/PageAccessRequestedPane_notification.graphql'
import getStrongestRole from '../../../utils/getStrongestRole'
import getPageAccessRequestState from '../getPageAccessRequestState'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPageExcerptRoot from './NotificationPageExcerptRoot'
import NotificationPaneSection from './NotificationPaneSection'
import PageAccessRequestButtons from './PageAccessRequestButtons'
import PageNoAccessNotice from './PageNoAccessNotice'
import PagePreviewCard from './PagePreviewCard'
import PageSharedWith from './PageSharedWith'
import PageSharingSettingsLink from './PageSharingSettingsLink'

interface Props {
  notification: PageAccessRequestedPane_notification$key
}

const PageAccessRequestedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PageAccessRequestedPane_notification on NotifyPageAccessRequested {
        id
        createdAt
        email
        page {
          id
          title
          isSyncedBlock
          deletedAt
          access {
            viewer
            public
            pendingRequests {
              reason
              user {
                id
                email
              }
            }
            users {
              role
              user {
                email
              }
            }
          }
          ...PagePreviewCard_page
          ...PageSharedWith_page
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {id, email, page} = notification
  const requestState = getPageAccessRequestState(notification, Date.now())
  const secondaryAction =
    requestState.kind === 'pending' ? (
      <PageAccessRequestButtons pageId={page.id} requesterId={requestState.requesterId} />
    ) : requestState.kind !== 'unanswerable' || requestState.canShare ? (
      <PageSharingSettingsLink pageId={page.id} title={page.title} />
    ) : null
  return (
    <NotificationGenericPane
      notification={notification}
      place={email}
      secondaryAction={secondaryAction}
    >
      {requestState.kind === 'pending' && requestState.reason && (
        <NotificationPaneSection label='Their note'>
          <p className='m-0 pl-0.5 text-fg-primary text-sm italic leading-[22px]'>
            “{requestState.reason}”
          </p>
        </NotificationPaneSection>
      )}
      <NotificationPaneSection label='The page'>
        {getStrongestRole(page.access) != null ? (
          <PagePreviewCard page={page} aside={<PageSharedWith page={page} />}>
            <NotificationPageExcerptRoot notificationId={id} />
          </PagePreviewCard>
        ) : (
          <PageNoAccessNotice title={page.title} isSyncedBlock={page.isSyncedBlock} />
        )}
      </NotificationPaneSection>
    </NotificationGenericPane>
  )
}

export default PageAccessRequestedPane
