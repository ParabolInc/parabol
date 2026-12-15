import underlineTabClassName from '../../components/underlineTabClassName'
import {cn} from '../../ui/cn'
import {ArrowUpward, Check} from '../../ui/icons'
import DemoAvatar from './DemoAvatar'
import {DEMO_PEOPLE} from './demoSampleData'

interface Props {
  draft: string
}

const DemoThreadComposer = ({draft}: Props) => (
  <div className='z-0 flex shrink-0 flex-col border border-hairline-field bg-surface-input shadow-discussion-input'>
    <div className='flex border-hairline border-b'>
      <span className={cn(underlineTabClassName, 'border-accent-active text-fg-primary')}>
        Comment
      </span>
      <span className={underlineTabClassName}>
        <Check className='size-4' />
        Task
      </span>
    </div>
    <div className='flex items-center justify-center p-1'>
      <DemoAvatar person={DEMO_PEOPLE[0]} className='m-2 size-8 text-[13px]' />
      <div className='flex min-h-6 grow items-center text-sm leading-4'>
        {draft || <span className='text-fg-muted'>Comment publicly</span>}
      </div>
      <span
        className={cn(
          'm-2 flex size-8 shrink-0 items-center justify-center rounded-md bg-accent transition-opacity',
          !draft && 'opacity-50'
        )}
      >
        <ArrowUpward className='m-1 size-5 text-white' />
      </span>
    </div>
  </div>
)

export default DemoThreadComposer
