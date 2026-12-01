export type SupportTier = 'starter' | 'team' | 'enterprise'

const TIER_LABELS: Record<SupportTier, string> = {
  starter: 'Starter',
  team: 'Team plan',
  enterprise: 'Enterprise'
}

const PLAN_LABELS: Record<SupportTier, string> = {
  starter: 'Starter plan',
  team: 'Team plan',
  enterprise: 'Enterprise plan'
}

export const getSupportPlanLabel = (tier: SupportTier) => PLAN_LABELS[tier]

const getSupportTierLabel = (tier: SupportTier) => TIER_LABELS[tier]

export default getSupportTierLabel
