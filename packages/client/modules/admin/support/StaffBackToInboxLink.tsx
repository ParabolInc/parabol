import {Link} from '@tanstack/react-router'
import backLinkClassName from '../../../ui/backLinkClassName'
import {cn} from '../../../ui/cn'
import {ArrowBack} from '../../../ui/icons'

const StaffBackToInboxLink = () => {
  return (
    <Link
      to='/admin/support'
      search={true}
      activeOptions={{exact: true}}
      className={cn(backLinkClassName, 'md:hidden')}
    >
      <ArrowBack className='size-4' />
      Back to Inbox
    </Link>
  )
}

export default StaffBackToInboxLink
