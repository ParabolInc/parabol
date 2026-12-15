import {Link} from '@tanstack/react-router'
import {Close} from '~/ui/icons'

const NewActivityHeader = () => (
  <header className='flex h-14 shrink-0 items-center gap-1 border-hairline border-b px-2 md:gap-2 md:px-4'>
    <Link
      to='/meetings'
      aria-label='Close'
      className='flex size-11 items-center justify-center rounded-md text-fg-secondary hover:bg-surface-hover md:size-9'
    >
      <Close className='text-[20px]' />
    </Link>
    <h1 className='m-0 font-semibold text-lg'>Start a meeting</h1>
  </header>
)

export default NewActivityHeader
