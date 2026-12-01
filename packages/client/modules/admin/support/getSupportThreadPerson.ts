import type {SupportOrgRole} from './getSupportRoleLabel'

interface SupportThreadStarter {
  name: string
  email?: string | null
  orgRole?: SupportOrgRole | null
}

interface SupportThreadPerson {
  name: string
  email: string | null
  orgRole: SupportOrgRole | null
}

const getSupportThreadPerson = (thread: {
  isStaffStarted: boolean
  startedBy: SupportThreadStarter | null | undefined
}): SupportThreadPerson => {
  const {isStaffStarted, startedBy} = thread
  if (isStaffStarted) return {name: 'Billing leaders', email: null, orgRole: null}
  if (!startedBy) return {name: 'Deleted user', email: null, orgRole: null}
  const {name, email, orgRole} = startedBy
  return {name, email: email ?? null, orgRole: orgRole ?? null}
}

export default getSupportThreadPerson
