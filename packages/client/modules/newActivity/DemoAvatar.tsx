import {cn} from '../../ui/cn'
import type {DemoPerson} from './demoSampleData'

interface Props {
  person: DemoPerson
  isActive?: boolean
  className?: string
}

const DemoAvatar = ({person, isActive, className}: Props) => (
  <span
    aria-hidden
    className={cn(
      'flex size-9 shrink-0 items-center justify-center rounded-full font-semibold text-white text-xs ring-offset-2 ring-offset-surface-card transition-shadow',
      person.color,
      isActive && 'ring-2 ring-fg-primary',
      className
    )}
  >
    {person.initials}
  </span>
)

export default DemoAvatar
