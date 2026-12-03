import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import NotificationAction from '~/components/NotificationAction'
import type {PageAccessRequested_notification$key} from '../__generated__/PageAccessRequested_notification.graphql'
import PAGE_ROLE_VERBS from '../utils/pageRoleVerbs'
import NotificationTemplate from './NotificationTemplate'

interface Props {
  notification: PageAccessRequested_notification$key
}

const PageAccessRequested = (props: Props) => {
  const {notification: notificationRef} = props
  const navigate = useNavigate()
  const notification = useFragment(
    graphql`
      fragment PageAccessRequested_notification on NotifyPageAccessRequested {
        ...NotificationTemplate_notification
        id
        name
        email
        picture
        page {
          id
          title
          isSyncedBlock
        }
        role
      }
    `,
    notificationRef
  )
  const {name, email, picture, page, role} = notification
  const {id: pageId, title, isSyncedBlock} = page
  const pageAccess = PAGE_ROLE_VERBS[role] ?? 'view'

  const goThere = () => {
    const pageSlug = pageId.split(':')[1]
    navigate({href: `/pages/${pageSlug}?share`})
  }

  return (
    <NotificationTemplate
      avatar={picture}
      message={
        isSyncedBlock ? (
          <>
            {name} wants to view the synced block <b>{title || '<Untitled>'}</b>.
          </>
        ) : (
          <>
            {name}({email}) has requested to <b>{pageAccess}</b> the page <b>{title}</b>
          </>
        )
      }
      notification={notification}
      action={<NotificationAction label={'Review permissions'} onClick={goThere} />}
    />
  )
}

export default PageAccessRequested
