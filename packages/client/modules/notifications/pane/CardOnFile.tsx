import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense} from 'react'
import {useFragment} from 'react-relay'
import type {CardOnFile_organization$key} from '../../../__generated__/CardOnFile_organization.graphql'
import isCreditCardEditable from '../../userDashboard/components/OrgBilling/isCreditCardEditable'

const OrgBillingCreditCardInfo = lazy(
  () =>
    import(
      /* webpackChunkName: 'OrgBillingCreditCardInfo' */ '../../userDashboard/components/OrgBilling/OrgBillingCreditCardInfo'
    )
)

interface Props {
  organization: CardOnFile_organization$key
}

const CardOnFile = ({organization: organizationRef}: Props) => {
  // Plan and card fields error for a former member and would blank the notification; their membership is null instead
  const {viewerOrganizationUser} = useFragment(
    graphql`
      fragment CardOnFile_organization on Organization {
        viewerOrganizationUser {
          organization {
            isBillingLeader
            billingTier
            creditCard {
              last4
            }
            ...OrgBillingCreditCardInfo_organization
          }
        }
      }
    `,
    organizationRef
  )
  const organization = viewerOrganizationUser?.organization
  if (!organization?.creditCard || !isCreditCardEditable(organization)) return null
  return (
    <Suspense fallback={null}>
      <OrgBillingCreditCardInfo organizationRef={organization} />
    </Suspense>
  )
}

export default CardOnFile
