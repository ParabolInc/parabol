import {ArrowBack, Close} from '../../ui/icons'
import BrowseFilterSelect from './BrowseFilterSelect'
import type {BrowseFilter} from './browseTemplates'
import TemplateSearchInput from './TemplateSearchInput'

interface Props {
  title: string
  query: string
  onQueryChange: (query: string) => void
  isSearchFocused: boolean
  searchPlaceholder: string
  filters: BrowseFilter[] | null
  filterId: string
  onSelectFilter: (filterId: string) => void
  onClose: () => void
}

// from md up the page header holds the search box and a column holds the filters
const TemplateBrowserHeader = (props: Props) => {
  const {title, query, onQueryChange, isSearchFocused, searchPlaceholder, onClose} = props
  const {filters, filterId, onSelectFilter} = props
  return (
    <div className='flex shrink-0 flex-col gap-2 border-hairline border-b px-2 py-2 md:px-4'>
      <div className='flex items-center gap-1'>
        <button
          type='button'
          aria-label='Back'
          onClick={onClose}
          className='flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-secondary hover:bg-surface-hover md:hidden'
        >
          <ArrowBack className='text-[20px]' />
        </button>
        <h2 className='m-0 min-w-0 flex-1 truncate font-semibold text-base md:text-lg'>{title}</h2>
        <button
          type='button'
          aria-label='Close'
          onClick={onClose}
          className='hidden size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-secondary hover:bg-surface-hover md:flex'
        >
          <Close className='text-[20px]' />
        </button>
      </div>
      <div className='flex gap-2 px-1 pb-1 md:hidden'>
        <TemplateSearchInput
          value={query}
          onChange={onQueryChange}
          onEscape={onClose}
          placeholder={searchPlaceholder}
          focusOnMount={isSearchFocused}
          className='flex-1'
        />
        {filters && (
          <BrowseFilterSelect
            filters={filters}
            filterId={filterId}
            onSelectFilter={onSelectFilter}
          />
        )}
      </div>
    </div>
  )
}

export default TemplateBrowserHeader
