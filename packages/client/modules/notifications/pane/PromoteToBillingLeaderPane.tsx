import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PromoteToBillingLeaderPane_notification$key} from '../../../__generated__/PromoteToBillingLeaderPane_notification.graphql'
import BillingLeaderOrganizationRoot from './BillingLeaderOrganizationRoot'
import NotificationGenericPane from './NotificationGenericPane'

interface Props {
  notification: PromoteToBillingLeaderPane_notification$key
}

const PromoteToBillingLeaderPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PromoteToBillingLeaderPane_notification on NotifyPromoteToOrgLeader {
        organization {
          id
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  return (
    <NotificationGenericPane notification={notification} place={null}>
      <BillingLeaderOrganizationRoot orgId={notification.organization.id} />
    </NotificationGenericPane>
  )
}

export default PromoteToBillingLeaderPane
