import {cn} from '../../ui/cn'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  content: string
  owner: DemoPerson
  isActive: boolean
}

// an agenda topic in the meeting sidebar, drawn like production's MeetingSubnavItem
const DemoAgendaListItem = ({content, owner, isActive}: Props) => (
  <div
    className={cn(
      'relative my-0.5 flex min-h-10 shrink-0 items-center rounded-md border-l-[3px] border-l-transparent py-2 text-fg-primary text-sm before:absolute before:inset-y-1 before:left-px before:w-[3px] before:rounded-full',
      isActive && 'bg-surface-phase-active before:bg-accent-active'
    )}
  >
    <span className='min-w-0 flex-1 truncate @min-[900px]:pl-7 pl-4'>{content}</span>
    <span className='flex h-[22px] items-center pr-2 pl-1'>
      <DemoAvatar person={owner} className='size-6 text-[9px]' />
    </span>
  </div>
)

export default DemoAgendaListItem
