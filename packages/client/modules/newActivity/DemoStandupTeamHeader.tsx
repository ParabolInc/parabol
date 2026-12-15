import {cn} from '../../ui/cn'
import {Checklist, GridOn, Notes} from '../../ui/icons'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  members: readonly {person: DemoPerson; hasShared: boolean}[]
}

const LAYOUTS = [
  {label: 'Grid', Icon: GridOn},
  {label: 'Feed', Icon: Notes},
  {label: 'By question', Icon: Checklist}
]

// a member who hasn't shared keeps their place in the stack, so it doesn't grow when they do
const DemoStandupTeamHeader = ({members}: Props) => {
  const sharedCount = members.filter(({hasShared}) => hasShared).length
  return (
    <div className='mx-auto w-full max-w-[1240px] px-[5%] py-2'>
      <div className='mx-auto flex w-full @min-[900px]:max-w-none max-w-[640px] items-center gap-3'>
        <div className='flex items-center'>
          {members.map(({person, hasShared}, idx) => (
            <DemoAvatar
              key={person.initials}
              person={person}
              className={cn(
                'size-7 border-2 border-surface-card text-[10px] transition-opacity',
                idx > 0 && '-ml-2',
                !hasShared && 'opacity-0'
              )}
            />
          ))}
        </div>
        <div className='flex min-w-0 flex-1 flex-col'>
          <h3 className='m-0 font-semibold text-base'>Team updates</h3>
          <div className='text-fg-muted text-xs'>
            {sharedCount} shared · {members.length - sharedCount} not shared
          </div>
        </div>
        <div className='flex rounded-md border border-hairline bg-surface-card p-0.5'>
          {LAYOUTS.map(({label, Icon}, idx) => (
            <span
              key={label}
              className={cn(
                'flex h-7 items-center gap-1 rounded px-2.5 font-semibold text-xs',
                idx === 0 ? 'bg-surface-selected text-fg-selected' : 'text-fg-secondary'
              )}
            >
              <Icon className='size-4' />
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default DemoStandupTeamHeader
