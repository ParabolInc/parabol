import type {TierEnum} from '../../../../__generated__/OrganizationSubscription.graphql'

const isCreditCardEditable = ({
  isBillingLeader,
  billingTier
}: {
  isBillingLeader: boolean
  billingTier: TierEnum
}) => isBillingLeader && billingTier === 'team'

export default isCreditCardEditable
