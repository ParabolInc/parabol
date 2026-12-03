import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessGrantedContent_notification$key} from '~/__generated__/PageAccessGrantedContent_notification.graphql'
import {getPageSlug} from '../../../tiptap/getPageSlug'
import {GQLID} from '../../../utils/GQLID'
import PAGE_ROLE_VERBS from '../../../utils/pageRoleVerbs'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: PageAccessGrantedContent_notification$key
  children: NotificationContentRender
}

const PageAccessGrantedContent = ({notification: notificationRef, children}: Props) => {
  const {ownerName, ownerPicture, role, page} = useFragment(
    graphql`
      fragment PageAccessGrantedContent_notification on NotifyPageAccessGranted {
        ownerName
        ownerPicture
        role
        page {
          id
          title
        }
      }
    `,
    notificationRef
  )
  const [pageCode] = GQLID.fromKey(page.id)
  return children({
    avatar: {kind: 'person', picture: ownerPicture ?? null},
    message: (
      <>
        <b>{ownerName}</b> invited you to <b>{PAGE_ROLE_VERBS[role] ?? 'view'}</b> the page{' '}
        <b>{page.title || '<Untitled>'}</b>
      </>
    ),
    place: page.title || null,
    action: {label: 'View page', href: `/pages/${getPageSlug(pageCode, page.title)}`}
  })
}

export default PageAccessGrantedContent
