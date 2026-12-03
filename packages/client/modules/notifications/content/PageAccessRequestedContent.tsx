import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessRequestedContent_notification$key} from '~/__generated__/PageAccessRequestedContent_notification.graphql'
import getPagePath from '../../../tiptap/getPagePath'
import getPageRoleVerb from '../../../utils/getPageRoleVerb'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: PageAccessRequestedContent_notification$key
  children: NotificationContentRender
}

const PageAccessRequestedContent = ({notification: notificationRef, children}: Props) => {
  const {name, email, picture, role, page} = useFragment(
    graphql`
      fragment PageAccessRequestedContent_notification on NotifyPageAccessRequested {
        name
        email
        picture
        role
        page {
          id
          title
          isSyncedBlock
        }
      }
    `,
    notificationRef
  )
  const requesterName = name || email
  const pageTitle = page.title || '<Untitled>'
  return children({
    avatar: {kind: 'person', picture: picture ?? null},
    message: page.isSyncedBlock ? (
      <>
        <b>{requesterName}</b> wants to view the synced block <b>{pageTitle}</b>
      </>
    ) : (
      <>
        <b>{requesterName}</b> requested to <b>{getPageRoleVerb(role)}</b> <b>{pageTitle}</b>
      </>
    ),
    place: page.title || null,
    action: {
      label: 'Review permissions',
      href: `${getPagePath(page.id, page.title).path}?share`
    }
  })
}

export default PageAccessRequestedContent
