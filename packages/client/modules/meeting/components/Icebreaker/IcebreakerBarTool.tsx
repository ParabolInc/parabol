import type {ReactNode} from 'react'
import {Button} from '../../../../ui/Button/Button'
import {Tooltip} from '../../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../../ui/Tooltip/TooltipTrigger'
import IcebreakerSwapConfirm from './IcebreakerSwapConfirm'
import type {IcebreakerTurn} from './IcebreakerTurn'
import type {IcebreakerCardKind} from './icebreakerCardKinds'

export interface SwapConfirmation {
  kind: IcebreakerCardKind
  answeredTurns: IcebreakerTurn[]
  firstTurn: IcebreakerTurn
  viewerId: string
}

interface Props {
  label: string
  tooltip: string
  disabled?: boolean
  // when answers would be cleared, the tool asks first
  confirmation?: SwapConfirmation | null
  onClick: () => void
  children: ReactNode
}

const IcebreakerBarTool = ({label, tooltip, disabled, confirmation, onClick, children}: Props) => {
  const button = (
    <Button
      variant='ghost'
      shape='icon'
      size='sm'
      aria-label={label}
      disabled={disabled}
      onClick={confirmation ? undefined : onClick}
      className='h-7 w-8 rounded-md border border-white/30 text-white hover:bg-white/10 hover:opacity-100'
    >
      {children}
    </Button>
  )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* the span keeps the tooltip working while the button is disabled */}
        <span className='inline-flex'>
          {confirmation ? (
            <IcebreakerSwapConfirm {...confirmation} onConfirm={onClick}>
              {button}
            </IcebreakerSwapConfirm>
          ) : (
            button
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent side='bottom'>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

export default IcebreakerBarTool
