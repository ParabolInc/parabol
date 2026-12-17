import {Button} from '../../../../ui/Button/Button'
import {cn} from '../../../../ui/cn'
import type {SwapConfirmation} from './IcebreakerBarTool'
import IcebreakerSwapConfirm from './IcebreakerSwapConfirm'
import {ICEBREAKER_CARD_KINDS, type IcebreakerCardKind} from './icebreakerCardKinds'

interface Props {
  kind: IcebreakerCardKind
  isSelected: boolean
  disabled: boolean
  confirmation: Omit<SwapConfirmation, 'kind'> | null
  onSwap: () => void
}

// the card's own kind is the picked tab; another tab deals a card of that kind for everyone
const IcebreakerKindTab = ({kind, isSelected, disabled, confirmation, onSwap}: Props) => {
  const {label, Icon} = ICEBREAKER_CARD_KINDS[kind]
  const tab = (
    <Button
      variant='ghost'
      size='sm'
      aria-pressed={isSelected}
      aria-label={label}
      disabled={disabled && !isSelected}
      onClick={isSelected || confirmation ? undefined : onSwap}
      className={cn(
        'h-7 gap-1.5 rounded-md border px-2.5 text-xs hover:opacity-100',
        isSelected
          ? 'cursor-default border-white bg-white text-slate-800'
          : 'border-white/30 text-white hover:bg-white/10'
      )}
    >
      <Icon className='text-sm' />
      <span className='hidden sm:inline'>{label}</span>
    </Button>
  )
  if (isSelected || !confirmation) return tab
  return (
    <IcebreakerSwapConfirm kind={kind} {...confirmation} onConfirm={onSwap}>
      {tab}
    </IcebreakerSwapConfirm>
  )
}

export default IcebreakerKindTab
