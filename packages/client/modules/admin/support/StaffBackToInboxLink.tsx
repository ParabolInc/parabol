import {Link} from '@tanstack/react-router'

const StaffBackToInboxLink = () => {
  return (
    <Link
      to='/admin/support'
      search={true}
      activeOptions={{exact: true}}
      className='w-fit text-accent-strong text-sm md:hidden'
    >
      Back to inbox
    </Link>
  )
}

export default StaffBackToInboxLink
