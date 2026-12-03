import {Link} from '@tanstack/react-router'
import {ArrowBack} from '../../../ui/icons'

const StaffBackToInboxLink = () => {
  return (
    <Link
      to='/admin/support'
      search={true}
      activeOptions={{exact: true}}
      className='inline-flex w-fit items-center gap-1 text-accent-strong text-sm md:hidden'
    >
      <ArrowBack className='size-4' />
      Back to Inbox
    </Link>
  )
}

export default StaffBackToInboxLink
