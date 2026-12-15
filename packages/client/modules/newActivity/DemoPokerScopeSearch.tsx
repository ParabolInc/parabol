import {Close, ExpandMore, FilterList, Search} from '../../ui/icons'
import {DEMO_ISSUE_QUERY} from './demoSampleData'

const DemoPokerScopeSearch = () => (
  <div className='shrink-0 p-4'>
    <div className='flex h-11 w-full items-center rounded border border-hairline-strong px-4'>
      <span className='flex items-center pr-2 text-fg-secondary'>
        <Search />
        <ExpandMore className='-ml-2 size-[18px] text-fg-primary' />
      </span>
      <span className='min-w-0 flex-1 truncate p-3 text-base text-fg-primary'>
        {DEMO_ISSUE_QUERY}
      </span>
      <Close className='m-3 text-fg-secondary' />
      <span className='ml-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-sky-500'>
        <FilterList className='size-[18px] text-white' />
      </span>
    </div>
    <div className='flex w-full pt-2 pl-18'>
      <span className='whitespace-nowrap font-medium text-base text-fg-secondary'>
        Current filters:
      </span>
      <span className='w-full truncate px-1 pr-6 font-semibold text-base text-fg-secondary italic'>
        None
      </span>
    </div>
  </div>
)

export default DemoPokerScopeSearch
