import {cn} from '../../ui/cn'
import type {BrowseFilter} from './browseTemplates'

interface Props {
  filters: BrowseFilter[]
  filterId: string
  onSelectFilter: (filterId: string) => void
}

const BrowseFilterList = (props: Props) => {
  const {filters, filterId, onSelectFilter} = props
  return (
    <nav
      aria-label='Template filters'
      className='hidden w-52 shrink-0 flex-col gap-0.5 overflow-y-auto border-hairline border-r p-2 md:flex'
    >
      {filters.map(({id, label, count}) => (
        <button
          key={id}
          type='button'
          aria-pressed={id === filterId}
          onClick={() => onSelectFilter(id)}
          className={cn(
            'flex min-h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-md border-0 bg-transparent px-2.5 text-left text-fg-primary text-sm hover:bg-surface-hover',
            id === filterId && 'bg-surface-hover font-semibold'
          )}
        >
          <span className='truncate'>{label}</span>
          <span className='text-fg-muted text-xs'>{count}</span>
        </button>
      ))}
    </nav>
  )
}

export default BrowseFilterList
