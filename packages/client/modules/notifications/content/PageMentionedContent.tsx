import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageMentionedContent_notification$key} from '~/__generated__/PageMentionedContent_notification.graphql'
import getPagePath from '../../../tiptap/getPagePath'
import {PAGE_MENTION_HASH} from '../../../tiptap/pageMentionHash'
import getStrongestRole from '../../../utils/getStrongestRole'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
import type {NotificationContentRender} from './NotificationContent'

const ACCESS_REQUESTED_LABEL = 'Access requested'

interface Props {
  notification: PageMentionedContent_notification$key
  children: NotificationContentRender
}

const PageMentionedContent = ({notification: notificationRef, children}: Props) => {
  const {mentionAuthor, page} = useFragment(
    graphql`
      fragment PageMentionedContent_notification on NotifyPageMentioned {
        mentionAuthor: author {
          preferredName
          picture
        }
        page {
          id
          title
          isSyncedBlock
          viewerAccessRequestedAt
          access {
            viewer
            public
          }
        }
      }
    `,
    notificationRef
  )
  const canOpenPage = getStrongestRole(page.access) != null
  const isAccessRequested = !canOpenPage && page.viewerAccessRequestedAt != null
  const isUnnamedSyncedBlock = page.isSyncedBlock && !page.title
  const pageName = isUnnamedSyncedBlock
    ? 'a synced block'
    : getPageDisplayTitle(page.title, page.isSyncedBlock)
  return children({
    avatar: {kind: 'person', picture: mentionAuthor.picture},
    message: (
      <>
        <b>{mentionAuthor.preferredName}</b> mentioned you in{' '}
        {isUnnamedSyncedBlock ? (
          <>
            {pageName}
            {!canOpenPage && ' you can’t open yet'}
          </>
        ) : (
          <>
            <b>{pageName}</b>
            {!canOpenPage && ', a Page you can’t open yet'}
          </>
        )}
      </>
    ),
    place: page.title || null,
    action: canOpenPage
      ? {
          label: 'Open the Page',
          href: `${getPagePath(page.id, page.title).path}${PAGE_MENTION_HASH}`
        }
      : null,
    resolvedLabel: isAccessRequested ? ACCESS_REQUESTED_LABEL : undefined,
    resolvedSentence: isAccessRequested
      ? `${ACCESS_REQUESTED_LABEL}. You can open ${pageName} once an owner approves.`
      : undefined
  })
}

export default PageMentionedContent
