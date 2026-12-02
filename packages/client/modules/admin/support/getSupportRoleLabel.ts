export type SupportOrgRole = 'BILLING_LEADER' | 'ORG_ADMIN'

const ROLE_LABELS: Record<SupportOrgRole, string> = {
  BILLING_LEADER: 'Billing Leader',
  ORG_ADMIN: 'Org Admin'
}

const getSupportRoleLabel = (role: SupportOrgRole | null | undefined) =>
  role ? ROLE_LABELS[role] : null

export default getSupportRoleLabel
