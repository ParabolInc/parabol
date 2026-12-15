import {Launch, MoreVert, Refresh, UnfoldMore} from '../../ui/icons'
import {DEMO_ISSUE_KEYS, DEMO_STORY_DESCRIPTION} from './demoPokerSampleData'
import {DEMO_ISSUES} from './demoSampleData'

const CARD_ICONS = [
  {name: 'refresh', Icon: Refresh},
  {name: 'expand', Icon: UnfoldMore},
  {name: 'options', Icon: MoreVert}
]

const DemoPokerStoryCard = () => (
  <div className='flex shrink-0 px-4 pt-4 pb-1'>
    <div className='mx-auto w-full max-w-[1504px] rounded bg-surface-card p-3 px-4 shadow-card'>
      <div className='mb-2 flex w-full items-start justify-between'>
        <h1 className='m-0 font-semibold text-base leading-6'>{DEMO_ISSUES[0]}</h1>
        <span className='flex'>
          {CARD_ICONS.map(({name, Icon}) => (
            <span
              key={name}
              className='flex h-6 min-w-6 items-center justify-center text-fg-primary opacity-50'
            >
              <Icon className='text-lg' />
            </span>
          ))}
        </span>
      </div>
      <div className='max-h-[30px] overflow-hidden text-fg-primary text-sm leading-5'>
        {DEMO_STORY_DESCRIPTION}
      </div>
      <span className='mt-2.5 flex items-center text-accent text-xs leading-5'>
        {DEMO_ISSUE_KEYS[0]}
        <Launch className='ml-1 size-[18px]' />
      </span>
    </div>
  </div>
)

export default DemoPokerStoryCard
