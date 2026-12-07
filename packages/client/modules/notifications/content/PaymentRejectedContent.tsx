import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PaymentRejectedContent_notification$key} from '~/__generated__/PaymentRejectedContent_notification.graphql'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: PaymentRejectedContent_notification$key
  children: NotificationContentRender
}

const PaymentRejectedContent = ({notification: notificationRef, children}: Props) => {
  const {brand, last4, organization} = useFragment(
    graphql`
      fragment PaymentRejectedContent_notification on NotifyPaymentRejected {
        brand
        last4
        organization {
          id
          name
        }
      }
    `,
    notificationRef
  )
  return children({
    avatar: {kind: 'parabol'},
    message: (
      <>
        Your <b>{brand}</b> card ending in <b>{last4}</b> was rejected
      </>
    ),
    place: organization.name,
    action: {label: 'Update payment method', href: `/me/organizations/${organization.id}`}
  })
}

export default PaymentRejectedContent
