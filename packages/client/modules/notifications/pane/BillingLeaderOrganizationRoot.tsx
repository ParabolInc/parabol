import {Suspense} from 'react'
import billingLeaderOrganizationQuery, {
  type BillingLeaderOrganizationQuery
} from '../../../__generated__/BillingLeaderOrganizationQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import BillingLeaderOrganization from './BillingLeaderOrganization'

interface Props {
  orgId: string
}

const BillingLeaderOrganizationRoot = ({orgId}: Props) => {
  const queryRef = useQueryLoaderNow<BillingLeaderOrganizationQuery>(
    billingLeaderOrganizationQuery,
    {orgId},
    'store-and-network'
  )
  return (
    <Suspense fallback={null}>
      <ErrorBoundary fallback={() => null}>
        {queryRef && <BillingLeaderOrganization queryRef={queryRef} />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default BillingLeaderOrganizationRoot
