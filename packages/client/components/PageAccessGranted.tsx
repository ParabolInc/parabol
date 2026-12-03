import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import NotificationAction from '~/components/NotificationAction'
import type {PageAccessGranted_notification$key} from '../__generated__/PageAccessGranted_notification.graphql'
import PAGE_ROLE_VERBS from '../utils/pageRoleVerbs'
import NotificationTemplate from './NotificationTemplate'

interface Props {
  notification: PageAccessGranted_notification$key
}

const PageAccessGranted = (props: Props) => {
  const {notification: notificationRef} = props
  const navigate = useNavigate()
  const notification = useFragment(
    graphql`
      fragment PageAccessGranted_notification on NotifyPageAccessGranted {
        ...NotificationTemplate_notification
        id
        ownerName
        ownerPicture
        page {
          id
          title
        }
        role
      }
    `,
    notificationRef
  )
  const {ownerName, ownerPicture, page, role} = notification
  const {id: pageId, title} = page
  const pageAccess = PAGE_ROLE_VERBS[role] ?? 'view'

  const goThere = () => {
    const pageSlug = pageId.split(':')[1]!
    navigate({to: '/pages/$pageSlug', params: {pageSlug}})
  }

  return (
    <NotificationTemplate
      avatar={ownerPicture}
      message={
        <>
          {ownerName} invited you to <b>{pageAccess}</b> the page <b>{title}</b>
        </>
      }
      notification={notification}
      action={<NotificationAction label={'View page'} onClick={goThere} />}
    />
  )
}

export default PageAccessGranted
