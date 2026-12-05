import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {CardOnFileQuery} from '../../../__generated__/CardOnFileQuery.graphql'
import isCreditCardEditable from '../../userDashboard/components/OrgBilling/isCreditCardEditable'

const OrgBillingCreditCardInfo = lazy(
  () =>
    import(
      /* webpackChunkName: 'OrgBillingCreditCardInfo' */ '../../userDashboard/components/OrgBilling/OrgBillingCreditCardInfo'
    )
)

interface Props {
  queryRef: PreloadedQuery<CardOnFileQuery>
}

const query = graphql`
  query CardOnFileQuery($orgId: ID!) {
    viewer {
      organization(orgId: $orgId) {
        isBillingLeader
        billingTier
        creditCard {
          last4
        }
        ...OrgBillingCreditCardInfo_organization
      }
    }
  }
`

const CardOnFile = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<CardOnFileQuery>(query, queryRef)
  const {organization} = viewer
  if (!organization?.creditCard || !isCreditCardEditable(organization)) return null
  return (
    <Suspense fallback={null}>
      <OrgBillingCreditCardInfo organizationRef={organization} />
    </Suspense>
  )
}

export default CardOnFile
