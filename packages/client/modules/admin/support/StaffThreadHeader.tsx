import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {StaffThreadHeader_thread$key} from '../../../__generated__/StaffThreadHeader_thread.graphql'
import getSupportRoleLabel from './getSupportRoleLabel'
import getSupportThreadPerson from './getSupportThreadPerson'
import {getSupportPlanLabel} from './getSupportTierLabel'

interface Props {
  thread: StaffThreadHeader_thread$key
}

const StaffThreadHeader = ({thread: threadRef}: Props) => {
  const thread = useFragment(
    graphql`
      fragment StaffThreadHeader_thread on SupportThread {
        status
        isStaffStarted
        organization {
          name
          tier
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
  const {status, organization} = thread
  const person = getSupportThreadPerson(thread)
  const details = [
    person.email,
    getSupportRoleLabel(person.orgRole),
    getSupportPlanLabel(organization.tier)
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <header className='flex shrink-0 items-start gap-4 border-hairline border-b px-4 py-3'>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <Link
          to='/admin/support'
          search={true}
          className='w-fit text-accent-strong text-sm md:hidden'
        >
          Back to inbox
        </Link>
        <h2 className='m-0 truncate font-semibold text-base text-fg-primary'>
          {`${organization.name} · ${person.name}`}
        </h2>
        <p className='m-0 truncate text-fg-secondary text-sm'>{details}</p>
      </div>
      <span className='shrink-0 text-fg-secondary text-sm'>
        {status === 'resolved' ? 'Resolved' : 'Open'}
      </span>
    </header>
  )
}

export default StaffThreadHeader
