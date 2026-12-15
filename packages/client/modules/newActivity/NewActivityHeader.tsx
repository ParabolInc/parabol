import {Link} from '@tanstack/react-router'
import {cn} from '../../ui/cn'
import {Close, Search} from '../../ui/icons'
import TemplateSearchInput from './TemplateSearchInput'

interface Props {
  query: string
  onQueryChange: (query: string) => void
  onOpenSearch: () => void
  onCloseSearch: () => void
  searchPlaceholder: string
  className?: string
}

// a phone opens search in the template browser, which has room for its own box
const NewActivityHeader = (props: Props) => {
  const {query, onQueryChange, onOpenSearch, onCloseSearch, searchPlaceholder, className} = props
  return (
    <header
      className={cn(
        'flex h-14 shrink-0 items-center gap-1 border-hairline border-b px-2 md:gap-2 md:px-4',
        className
      )}
    >
      <Link
        to='/meetings'
        aria-label='Close'
        className='flex size-11 items-center justify-center rounded-md text-fg-secondary hover:bg-surface-hover md:size-9'
      >
        <Close className='text-[20px]' />
      </Link>
      <h1 className='m-0 min-w-0 flex-1 truncate font-semibold text-lg'>Start a meeting</h1>
      <TemplateSearchInput
        value={query}
        onChange={onQueryChange}
        onEscape={onCloseSearch}
        placeholder={searchPlaceholder}
        className='hidden w-72 md:flex'
      />
      <button
        type='button'
        aria-label='Search templates'
        onClick={onOpenSearch}
        className='flex size-11 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-secondary hover:bg-surface-hover md:hidden'
      >
        <Search className='text-[20px]' />
      </button>
    </header>
  )
}

export default NewActivityHeader
