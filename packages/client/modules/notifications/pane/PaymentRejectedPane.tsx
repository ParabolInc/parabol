import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PaymentRejectedPane_notification$key} from '../../../__generated__/PaymentRejectedPane_notification.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import CardOnFile from './CardOnFile'
import NotificationGenericPane from './NotificationGenericPane'

interface Props {
  notification: PaymentRejectedPane_notification$key
}

const PaymentRejectedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PaymentRejectedPane_notification on NotifyPaymentRejected {
        organization {
          ...CardOnFile_organization
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  return (
    <NotificationGenericPane notification={notification}>
      <ErrorBoundary fallback={() => null}>
        <CardOnFile organization={notification.organization} />
      </ErrorBoundary>
    </NotificationGenericPane>
  )
}

export default PaymentRejectedPane
