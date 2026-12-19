import {cn} from '~/ui/cn'
import {Group, Lock, Person} from '~/ui/icons'

export type PollStatus = 'live' | 'anonymous' | 'closed'

const chipByStatus = {
  live: {Icon: Group, label: 'Live'},
  anonymous: {Icon: Person, label: 'Anonymous'},
  closed: {Icon: Lock, label: 'Closed'}
} as const

interface Props {
  status: PollStatus
}

const PollStatusChip = ({status}: Props) => {
  const {Icon, label} = chipByStatus[status]
  return (
    <span
      className={cn(
        'ml-auto inline-flex h-5 items-center gap-1 rounded-full px-2 font-semibold text-[11px] leading-4',
        status === 'live'
          ? 'bg-callout-tip-fill text-callout-tip-icon shadow-[inset_0_0_0_1px_var(--color-callout-tip-edge)]'
          : 'bg-surface-well text-fg-primary'
      )}
    >
      <Icon className='text-[13px]' />
      <span>{label}</span>
    </span>
  )
}

export default PollStatusChip
