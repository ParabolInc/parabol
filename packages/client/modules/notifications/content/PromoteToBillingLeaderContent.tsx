import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PromoteToBillingLeaderContent_notification$key} from '~/__generated__/PromoteToBillingLeaderContent_notification.graphql'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: PromoteToBillingLeaderContent_notification$key
  children: NotificationContentRender
}

const PromoteToBillingLeaderContent = ({notification: notificationRef, children}: Props) => {
  const {organization} = useFragment(
    graphql`
      fragment PromoteToBillingLeaderContent_notification on NotifyPromoteToOrgLeader {
        organization {
          id
          name
          picture
        }
      }
    `,
    notificationRef
  )
  return children({
    avatar: {kind: 'organization', picture: organization.picture ?? null},
    message: (
      <>
        You’ve been promoted to billing leader for <b>{organization.name}</b>
      </>
    ),
    place: organization.name,
    action: {label: 'See organization', href: `/me/organizations/${organization.id}`}
  })
}

export default PromoteToBillingLeaderContent
