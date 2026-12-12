import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PromoteToBillingLeaderPane_notification$key} from '../../../__generated__/PromoteToBillingLeaderPane_notification.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import BillingLeaderOrganization from './BillingLeaderOrganization'
import NotificationGenericPane from './NotificationGenericPane'

interface Props {
  notification: PromoteToBillingLeaderPane_notification$key
}

const PromoteToBillingLeaderPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PromoteToBillingLeaderPane_notification on NotifyPromoteToOrgLeader {
        organization {
          ...BillingLeaderOrganization_organization
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  return (
    <NotificationGenericPane notification={notification} place={null}>
      <ErrorBoundary fallback={() => null}>
        <BillingLeaderOrganization organization={notification.organization} />
      </ErrorBoundary>
    </NotificationGenericPane>
  )
}

export default PromoteToBillingLeaderPane
