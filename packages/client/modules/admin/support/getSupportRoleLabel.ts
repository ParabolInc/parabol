import type {OrgUserRole} from '../../../__generated__/StaffThreadHeader_thread.graphql'

const ROLE_LABELS: Record<OrgUserRole, string> = {
  BILLING_LEADER: 'Billing Leader',
  ORG_ADMIN: 'Org Admin'
}

const getSupportRoleLabel = (role: OrgUserRole | null | undefined) =>
  role ? ROLE_LABELS[role] : null

export default getSupportRoleLabel
