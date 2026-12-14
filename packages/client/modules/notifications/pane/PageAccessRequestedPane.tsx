import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessRequestedPane_notification$key} from '../../../__generated__/PageAccessRequestedPane_notification.graphql'
import useFocusRescue from '../../../hooks/useFocusRescue'
import getPageAccessRequestState from '../getPageAccessRequestState'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPagePreviewSection from './NotificationPagePreviewSection'
import NotificationPaneSection from './NotificationPaneSection'
import PageAccessRequestButtons from './PageAccessRequestButtons'
import PageContentExcerptOfPage from './PageContentExcerptOfPage'
import PageSharedWith from './PageSharedWith'
import PageSharingSettingsLink from './PageSharingSettingsLink'

interface Props {
  notification: PageAccessRequestedPane_notification$key
}

const PageAccessRequestedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PageAccessRequestedPane_notification on NotifyPageAccessRequested {
        createdAt
        email
        page {
          id
          title
          deletedAt
          access {
            viewer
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
          ...NotificationPagePreviewSection_page
          ...PageContentExcerptOfPage_page
          ...PageSharedWith_page
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {email, page} = notification
  const requestState = getPageAccessRequestState(notification, Date.now())
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(requestState.kind === 'pending')
  const secondaryAction =
    requestState.kind === 'pending' ? (
      <PageAccessRequestButtons pageId={page.id} requesterId={requestState.requesterId} />
    ) : requestState.canShare ? (
      <PageSharingSettingsLink pageId={page.id} title={page.title} />
    ) : null
  return (
    <NotificationGenericPane
      notification={notification}
      place={email}
      secondaryAction={secondaryAction}
      resolvedLineRef={resolvedLineRef}
    >
      {requestState.kind === 'pending' && requestState.reason && (
        <NotificationPaneSection label='Their note'>
          <p className='wrap-break-word m-0 pl-0.5 text-fg-primary text-sm italic leading-[22px]'>
            “{requestState.reason}”
          </p>
        </NotificationPaneSection>
      )}
      <NotificationPagePreviewSection
        page={page}
        label='The page'
        excerpt={<PageContentExcerptOfPage page={page} />}
        renderAside={() => <PageSharedWith page={page} />}
      />
    </NotificationGenericPane>
  )
}

export default PageAccessRequestedPane
