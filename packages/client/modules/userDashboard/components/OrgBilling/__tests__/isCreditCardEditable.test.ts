import isCreditCardEditable from '../isCreditCardEditable'

test.each([
  {isBillingLeader: true, billingTier: 'team', isEditable: true},
  {isBillingLeader: true, billingTier: 'enterprise', isEditable: false},
  {isBillingLeader: true, billingTier: 'starter', isEditable: false},
  {isBillingLeader: false, billingTier: 'team', isEditable: false}
] as const)(
  'a billing leader: $isBillingLeader, on $billingTier, can update the card: $isEditable',
  ({isBillingLeader, billingTier, isEditable}) => {
    expect(isCreditCardEditable({isBillingLeader, billingTier})).toBe(isEditable)
  }
)
