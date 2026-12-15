import {cn} from '../../../../ui/cn'
import {CHECK_IN_CARD_KINDS, type CheckInCardKind} from './checkInCardKinds'

const CheckInCardChip = ({kind, className}: {kind: CheckInCardKind; className?: string}) => {
  const {label, Icon, chipClassName} = CHECK_IN_CARD_KINDS[kind]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold',
        chipClassName,
        className
      )}
    >
      <Icon className='text-[1.15em]' />
      {label}
    </span>
  )
}

export default CheckInCardChip
