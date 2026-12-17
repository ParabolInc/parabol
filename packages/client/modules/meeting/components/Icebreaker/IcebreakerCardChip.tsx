import {cn} from '../../../../ui/cn'
import {ICEBREAKER_CARD_KINDS, type IcebreakerCardKind} from './icebreakerCardKinds'

const IcebreakerCardChip = ({kind, className}: {kind: IcebreakerCardKind; className?: string}) => {
  const {label, Icon, chipClassName} = ICEBREAKER_CARD_KINDS[kind]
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

export default IcebreakerCardChip
