import Checkbox from '../../components/Checkbox'
import {Button} from '../../ui/Button/Button'
import {Add} from '../../ui/icons'
import getSelectAllTitle from '../../utils/getSelectAllTitle'
import DemoPokerScopeSearch from './DemoPokerScopeSearch'
import DemoPokerScopeTabs from './DemoPokerScopeTabs'
import {DEMO_ISSUE_KEYS} from './demoPokerSampleData'
import {DEMO_ISSUES} from './demoSampleData'

interface Props {
  step: number
}

const DemoPokerScopeScene = ({step}: Props) => {
  const selectedCount = Math.min(step, DEMO_ISSUES.length)
  const isAllSelected = selectedCount === DEMO_ISSUES.length
  const selectAllState = isAllSelected ? true : selectedCount === 0 ? false : null
  return (
    <div className='flex h-full flex-col items-center justify-center'>
      <div className='relative flex h-[70%] w-4/5 max-w-[1040px] flex-col overflow-hidden rounded-lg bg-surface-card shadow-card'>
        <DemoPokerScopeTabs />
        <DemoPokerScopeSearch />
        <div className='flex shrink-0 px-4 py-2'>
          <Checkbox active={selectAllState} className='cursor-default' />
          <span className='pb-5 pl-4 font-semibold'>
            {getSelectAllTitle(
              DEMO_ISSUES.length - selectedCount,
              selectedCount,
              'issue',
              selectAllState
            )}
          </span>
        </div>
        {DEMO_ISSUES.map((summary, idx) => (
          <div key={summary} className='flex shrink-0 py-2 pl-4'>
            <Checkbox active={idx < selectedCount} className='cursor-default' />
            <span className='flex flex-col pl-4'>
              {summary}
              <span className='text-accent text-xs leading-5'>{DEMO_ISSUE_KEYS[idx]}</span>
            </span>
          </div>
        ))}
        <Button
          asChild
          variant='raised'
          className='absolute right-4 bottom-4 min-w-[150px] cursor-default bg-sky-500 px-3 py-[10px] text-white'
        >
          <span>
            <Add className='mr-2' />
            New Issue
          </span>
        </Button>
      </div>
    </div>
  )
}

export default DemoPokerScopeScene
