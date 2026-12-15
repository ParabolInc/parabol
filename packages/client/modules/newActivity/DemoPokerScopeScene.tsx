import {cn} from '../../ui/cn'
import {Search} from '../../ui/icons'
import {DEMO_ISSUE_QUERY, DEMO_ISSUES} from './demoSampleData'

interface Props {
  step: number
}

// A search pulls in the sprint's issues and each one is added to the meeting
const DemoPokerScopeScene = ({step}: Props) => (
  <div className='flex h-full items-center justify-center p-8'>
    <div className='flex w-full max-w-lg flex-col gap-3 rounded-xl border border-hairline bg-surface-card p-5 shadow-sm'>
      <div className='flex gap-1.5 text-xs'>
        {['Jira', 'GitHub', 'Linear', 'Parabol'].map((source, idx) => (
          <span
            key={source}
            className={cn(
              'rounded-md px-2 py-1',
              idx === 0 ? 'bg-surface-well font-semibold' : 'text-fg-secondary'
            )}
          >
            {source}
          </span>
        ))}
      </div>
      <div className='flex h-9 items-center gap-2 rounded-md border border-hairline-field px-3 font-mono text-fg-secondary text-xs'>
        <Search className='text-base text-fg-muted' />
        {DEMO_ISSUE_QUERY}
      </div>
      <ul className='m-0 flex list-none flex-col gap-1 p-0'>
        {DEMO_ISSUES.map((issue, idx) => {
          const isAdded = step > idx
          return (
            <li key={issue} className='flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm'>
              <span
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-sm border border-hairline-strong text-[11px] text-white transition-colors',
                  isAdded && 'border-tomato-600 bg-tomato-600'
                )}
              >
                {isAdded ? '✓' : ''}
              </span>
              <span className='text-fg-muted text-xs'>PAR-{412 + idx}</span>
              <span className='min-w-0 truncate'>{issue}</span>
            </li>
          )
        })}
      </ul>
    </div>
  </div>
)

export default DemoPokerScopeScene
