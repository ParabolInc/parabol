import {useMatchRoute} from '@tanstack/react-router'
import SearchQueryInput from '../../../components/SearchQueryInput'
import {cn} from '../../../ui/cn'

const StaffSupportHeader = () => {
  const matchRoute = useMatchRoute()
  const isThreadOpen = !!matchRoute({to: '/admin/support/$threadId'})
  return (
    <header className='flex shrink-0 items-center gap-4 border-hairline border-b bg-surface-card px-4 py-2'>
      <h1 className='m-0 font-semibold text-fg-primary text-xl'>Support</h1>
      <div className={cn('ml-auto w-full max-w-md md:block', isThreadOpen ? 'hidden' : 'block')}>
        <SearchQueryInput label='Search orgs, people, threads' />
      </div>
    </header>
  )
}

export default StaffSupportHeader
