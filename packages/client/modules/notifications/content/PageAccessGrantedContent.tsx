import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessGrantedContent_notification$key} from '~/__generated__/PageAccessGrantedContent_notification.graphql'
import getPagePath from '../../../tiptap/getPagePath'
import getPageRoleVerb from '../../../utils/getPageRoleVerb'
import getStrongestRole from '../../../utils/getStrongestRole'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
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
          isSyncedBlock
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
  return children({
    avatar: {kind: 'person', picture: ownerPicture ?? null},
    message: (
      <>
        <b>{ownerName}</b> invited you to <b>{getPageRoleVerb(role)}</b>{' '}
        {page.isSyncedBlock && !page.title ? (
          'a synced block'
        ) : (
          <>
            the page <b>{getPageDisplayTitle(page.title, page.isSyncedBlock)}</b>
          </>
        )}
      </>
    ),
    place: page.title || null,
    action: canOpenPage ? {label: 'View page', href: getPagePath(page.id, page.title).path} : null
  })
}

export default PageAccessGrantedContent
