import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {RequestToJoinOrgContent_notification$key} from '~/__generated__/RequestToJoinOrgContent_notification.graphql'
import openRequestToJoinOrgReview from '../../../utils/openRequestToJoinOrgReview'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: RequestToJoinOrgContent_notification$key
  children: NotificationContentRender
}

const RequestToJoinOrgContent = ({notification: notificationRef, children}: Props) => {
  const {name, email, picture, domainJoinRequestId} = useFragment(
    graphql`
      fragment RequestToJoinOrgContent_notification on NotifyRequestToJoinOrg {
        name
        email
        picture
        domainJoinRequestId
      }
    `,
    notificationRef
  )
  const navigate = useNavigate()
  return children({
    avatar: {kind: 'person', picture: picture ?? null},
    message: (
      <>
        <b>{name || email}</b> wants to join your organization
      </>
    ),
    place: null,
    action: {
      label: `Review ${email}`,
      onAct: () => openRequestToJoinOrgReview(navigate, domainJoinRequestId)
    }
  })
}

export default RequestToJoinOrgContent
