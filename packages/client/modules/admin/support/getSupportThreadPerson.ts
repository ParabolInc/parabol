import type {OrgUserRole} from '../../../__generated__/StaffThreadHeader_thread.graphql'
import {DELETED_USER_NAME} from '../../support/DELETED_USER_NAME'

interface SupportThreadStarter {
  name: string
  email?: string | null
  orgRole?: OrgUserRole | null
}

interface SupportThreadPerson {
  name: string
  email: string | null
  orgRole: OrgUserRole | null
}

const getSupportThreadPerson = (thread: {
  isStaffStarted: boolean
  startedBy: SupportThreadStarter | null | undefined
}): SupportThreadPerson => {
  const {isStaffStarted, startedBy} = thread
  if (isStaffStarted) return {name: 'Billing Leaders', email: null, orgRole: null}
  if (!startedBy) return {name: DELETED_USER_NAME, email: null, orgRole: null}
  const {name, email, orgRole} = startedBy
  return {name, email: email ?? null, orgRole: orgRole ?? null}
}

export default getSupportThreadPerson
