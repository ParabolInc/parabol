import type {ReactNode} from 'react'
import DemoAvatar from './DemoAvatar'
import {DEMO_PEOPLE} from './demoSampleData'

interface Props {
  title: string | undefined
  description: string | undefined
  action?: ReactNode
}

// the meeting's top bar: the phase on the left, the sample team the example runs with on the right
const DemoMeetingBar = ({title, description, action}: Props) => (
  <div className='flex h-14 shrink-0 items-center gap-4 border-hairline border-b px-5'>
    <div className='flex min-w-0 flex-1 flex-col'>
      <span className='truncate font-semibold text-fg-primary text-xl leading-6'>{title}</span>
      <span className='truncate text-[13px] text-fg-secondary leading-4'>{description}</span>
    </div>
    {action ?? (
      <>
        <span className='shrink-0 text-[13px] text-fg-secondary'>Example meeting</span>
        <span className='flex shrink-0'>
          {DEMO_PEOPLE.map((person) => (
            <DemoAvatar
              key={person.initials}
              person={person}
              className='-ml-1 size-8 text-[11px] ring-2 ring-surface-app ring-offset-0 first:ml-0'
            />
          ))}
        </span>
      </>
    )}
  </div>
)

export default DemoMeetingBar
