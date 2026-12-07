import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PaymentRejectedPane_notification$key} from '../../../__generated__/PaymentRejectedPane_notification.graphql'
import CardOnFileRoot from './CardOnFileRoot'
import NotificationGenericPane from './NotificationGenericPane'

interface Props {
  notification: PaymentRejectedPane_notification$key
}

const PaymentRejectedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PaymentRejectedPane_notification on NotifyPaymentRejected {
        organization {
          id
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  return (
    <NotificationGenericPane notification={notification}>
      <CardOnFileRoot orgId={notification.organization.id} />
    </NotificationGenericPane>
  )
}

export default PaymentRejectedPane
