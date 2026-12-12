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
  // billingTier is non-null but errors for a former member, blanking the notification; reading through their membership yields null instead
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
