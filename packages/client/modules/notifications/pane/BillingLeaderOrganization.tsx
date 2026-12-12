import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {BillingLeaderOrganization_organization$key} from '../../../__generated__/BillingLeaderOrganization_organization.graphql'
import Key from '../../../ui/icons/Key'
import makeDateString from '../../../utils/makeDateString'
import OrgPlanSentence from '../../userDashboard/components/OrgBilling/OrgPlanSentence'
import OrgUsage from '../../userDashboard/components/OrgBilling/OrgUsage'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'

interface Props {
  organization: BillingLeaderOrganization_organization$key
}

const BillingLeaderOrganization = ({organization: organizationRef}: Props) => {
  // tier and billingTier are non-null but error for a former member, blanking the notification; reading through their membership yields null instead
  const {viewerOrganizationUser} = useFragment(
    graphql`
      fragment BillingLeaderOrganization_organization on Organization {
        viewerOrganizationUser {
          organization {
            name
            tier
            billingTier
            periodEnd
            isBillingLeader
            ...OrgUsage_organization
          }
        }
      }
    `,
    organizationRef
  )
  if (!viewerOrganizationUser) return null
  const {organization} = viewerOrganizationUser
  const {name, tier, billingTier, periodEnd, isBillingLeader} = organization
  return (
    <>
      <NotificationPaneSection label='Organization'>
        <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-fg-primary text-sm leading-6'>
          <p className='m-0'>
            <OrgPlanSentence name={name} tier={tier} billingTier={billingTier} />
          </p>
          {periodEnd && (
            <p className='m-0 text-[13px] text-fg-secondary'>
              Billing cycle ends {makeDateString(periodEnd)}
            </p>
          )}
        </div>
        <OrgUsage organizationRef={organization} />
      </NotificationPaneSection>
      {isBillingLeader && (
        <NotificationPaneNote icon={Key} className='mt-6'>
          You can now change the plan and payment method, add and remove members, and get billing
          notices like this one.
        </NotificationPaneNote>
      )}
    </>
  )
}

export default BillingLeaderOrganization
