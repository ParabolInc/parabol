import {cn} from '../../ui/cn'
import {Description, Forum, PlaylistAddCheck, Search, Timeline} from '../../ui/icons'
import {DEMO_SUMMARY_TEAM} from './demoSummarySampleData'

interface Props {
  summaryTitles: readonly string[]
}

const NAV_ITEMS = [
  {label: 'Meetings', Icon: Forum},
  {label: 'Search', Icon: Search},
  {label: 'History', Icon: Timeline},
  {label: 'Tasks', Icon: PlaylistAddCheck}
]

// the dashboard behind the search, dimmed: its sidebar, and the team's folder of meeting summaries
const DemoSummaryDashboard = ({summaryTitles}: Props) => (
  <div className='flex h-full opacity-40'>
    <div className='flex w-40 shrink-0 flex-col gap-1 border-hairline border-r px-3 py-5 text-sm'>
      {NAV_ITEMS.map(({label, Icon}) => (
        <span
          key={label}
          className={cn(
            'flex items-center gap-2 rounded-md px-2 py-1',
            label === 'Search' && 'bg-surface-hover font-semibold'
          )}
        >
          <Icon className='size-4.5 text-fg-secondary' />
          {label}
        </span>
      ))}
      <span className='mt-4 px-2 font-semibold text-fg-secondary text-xs'>{DEMO_SUMMARY_TEAM}</span>
      <span className='flex items-center gap-2 px-2 py-1'>
        <Description className='size-4.5 text-fg-secondary' />
        Meeting Summaries
      </span>
    </div>
    <div className='flex min-w-0 flex-1 flex-col gap-1 px-8 pt-6'>
      <h3 className='m-0 mb-2 font-semibold text-xl'>Meeting Summaries</h3>
      {summaryTitles.map((title) => (
        <span key={title} className='flex items-center gap-2 py-1 text-sm'>
          <Description className='text-fg-secondary' />
          {title}
        </span>
      ))}
    </div>
  </div>
)

export default DemoSummaryDashboard
