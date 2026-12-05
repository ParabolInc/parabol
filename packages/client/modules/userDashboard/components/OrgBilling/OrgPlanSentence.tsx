import type {TierEnum} from '../../../../__generated__/OrganizationSubscription.graphql'
import {upperFirst} from '../../../../utils/upperFirst'

interface Props {
  name: string
  tier: TierEnum
  billingTier: TierEnum
}

const OrgPlanSentence = ({name, tier, billingTier}: Props) => (
  <>
    <span className='font-semibold'>{name}</span>
    <span className='font-normal'>{` is currently on ${
      tier !== billingTier ? 'a Free Trial for ' : ''
    }the `}</span>
    <span className='font-semibold'>{`${upperFirst(tier)} Plan.`}</span>
  </>
)

export default OrgPlanSentence
