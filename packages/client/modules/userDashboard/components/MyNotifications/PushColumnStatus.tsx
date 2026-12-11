import {cn} from '../../../../ui/cn'
import focusOutlineClassName from '../../../../ui/focusOutlineClassName'
import type {PushState} from './getPushState'

interface Props {
  pushState: PushState
  isTurningOn: boolean
  onTurnOn: () => void
}

const lineClassName = 'whitespace-nowrap text-xs leading-4'

const PushColumnStatus = ({pushState, isTurningOn, onTurnOn}: Props) => {
  if (pushState === 'off') {
    return (
      <button
        type='button'
        disabled={isTurningOn}
        onClick={onTurnOn}
        title='Show these notifications in this browser'
        className={cn(
          lineClassName,
          'cursor-pointer rounded-sm border-0 bg-transparent p-0 font-semibold text-accent hover:underline disabled:cursor-default disabled:opacity-50',
          focusOutlineClassName
        )}
      >
        Turn on
      </button>
    )
  }
  if (pushState === 'blocked') {
    return (
      <span className='relative block h-4 w-full'>
        <span
          title='Allow notifications from Parabol in this browser’s site settings to get push here'
          className={cn(lineClassName, 'absolute top-0 right-0 text-fg-secondary')}
        >
          Blocked by this browser
        </span>
      </span>
    )
  }
  return (
    <span aria-hidden className={cn(lineClassName, 'invisible')}>
      Turn on
    </span>
  )
}

export default PushColumnStatus
