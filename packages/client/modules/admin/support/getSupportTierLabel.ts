import type {TierEnum} from '../../../__generated__/SupportInboxRow_thread.graphql'
import {TierLabel} from '../../../types/constEnums'

interface SupportTiers {
  tier: TierEnum
  billingTier: TierEnum
}

const FREE_TRIAL_LABEL = 'Free Trial'

const ROW_LABELS: Record<TierEnum, string> = {
  starter: TierLabel.STARTER,
  team: `${TierLabel.TEAM} Plan`,
  enterprise: TierLabel.ENTERPRISE
}

const PLAN_LABELS: Record<TierEnum, string> = {
  starter: `${TierLabel.STARTER} Plan`,
  team: `${TierLabel.TEAM} Plan`,
  enterprise: `${TierLabel.ENTERPRISE} Plan`
}

export const getSupportPlanLabel = ({tier, billingTier}: SupportTiers) =>
  tier === billingTier ? PLAN_LABELS[tier] : FREE_TRIAL_LABEL

const getSupportTierLabel = ({tier, billingTier}: SupportTiers) =>
  tier === billingTier ? ROW_LABELS[tier] : FREE_TRIAL_LABEL

export default getSupportTierLabel
