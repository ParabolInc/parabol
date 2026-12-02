import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {StaffThreadHeader_thread$key} from '../../../__generated__/StaffThreadHeader_thread.graphql'
import TierTag from '../../../components/Tag/TierTag'
import {OrgUserRoleLabel} from '../../../types/constEnums'
import getSupportThreadPerson from './getSupportThreadPerson'
import StaffBackToInboxLink from './StaffBackToInboxLink'
import SupportThreadStatusButton from './SupportThreadStatusButton'

interface Props {
  thread: StaffThreadHeader_thread$key
}

const StaffThreadHeader = ({thread: threadRef}: Props) => {
  const thread = useFragment(
    graphql`
      fragment StaffThreadHeader_thread on SupportThread {
        id
        status
        isStaffStarted
        organization {
          name
          tier
          billingTier
        }
        startedBy {
          name
          email
          orgRole
        }
      }
    `,
    threadRef
  )
  const {id, status, organization} = thread
  const person = getSupportThreadPerson(thread)
  const {orgRole} = person
  const details = [person.email, orgRole && OrgUserRoleLabel[orgRole]].filter(Boolean).join(' · ')
  return (
    <header className='sticky top-0 z-10 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 border-hairline border-b bg-surface-card px-4 py-3 md:items-start'>
      <StaffBackToInboxLink />
      <div className='col-span-2 flex min-w-0 flex-col gap-0.5 md:col-span-1 md:row-start-1'>
        <h2 className='m-0 truncate font-semibold text-base text-fg-primary'>
          {`${organization.name} · ${person.name}`}
        </h2>
        <div className='flex min-w-0 items-center'>
          {details && <p className='m-0 truncate text-fg-secondary text-sm'>{details}</p>}
          <TierTag
            tier={organization.tier}
            billingTier={organization.billingTier}
            className='shrink-0 first:ml-0'
          />
        </div>
      </div>
      <div className='col-start-2 row-start-1 flex items-center gap-3'>
        <span className='text-fg-secondary text-sm'>
          {status === 'resolved' ? 'Resolved' : 'Open'}
        </span>
        <SupportThreadStatusButton threadId={id} status={status} />
      </div>
    </header>
  )
}

export default StaffThreadHeader
