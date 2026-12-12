import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageMentionedPane_notification$key} from '../../../__generated__/PageMentionedPane_notification.graphql'
import useFocusRescue from '../../../hooks/useFocusRescue'
import getStrongestRole from '../../../utils/getStrongestRole'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPagePreviewSection from './NotificationPagePreviewSection'
import PageMentionExcerpt from './PageMentionExcerpt'
import PageMentionRequestAccess from './PageMentionRequestAccess'

interface Props {
  notification: PageMentionedPane_notification$key
}

const PageMentionedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PageMentionedPane_notification on NotifyPageMentioned {
        id
        status
        excerpt @catch(to: RESULT)
        mentionAuthor: author {
          preferredName
        }
        page {
          id
          access {
            viewer
            public
          }
          ...NotificationPagePreviewSection_page
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {id, status, excerpt, mentionAuthor, page} = notification
  const canOpenPage = getStrongestRole(page.access) != null
  const isAccessRequested = status === 'CLICKED'
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(!canOpenPage && !isAccessRequested)
  return (
    <NotificationGenericPane
      notification={notification}
      place={null}
      mainAction={
        canOpenPage ? undefined : <PageMentionRequestAccess notificationId={id} pageId={page.id} />
      }
      resolvedLineRef={resolvedLineRef}
    >
      <NotificationPagePreviewSection
        page={page}
        label={canOpenPage ? 'Where you were mentioned' : 'The page'}
        showsTitle={false}
        noAccessMessage={`Request access to read what ${mentionAuthor.preferredName} wrote.`}
        excerpt={excerpt.ok ? <PageMentionExcerpt excerpt={excerpt.value ?? null} /> : null}
      />
    </NotificationGenericPane>
  )
}

export default PageMentionedPane
