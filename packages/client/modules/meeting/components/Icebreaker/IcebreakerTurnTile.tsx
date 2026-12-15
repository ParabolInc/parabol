import Avatar from '../../../../components/Avatar/Avatar'
import {cn} from '../../../../ui/cn'
import {Check, RecordVoiceOver} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'

interface Props {
  turn: CheckInTurn
  isSpeaking: boolean
  isNext: boolean
  isViewer: boolean
}

const IcebreakerTurnTile = ({turn, isSpeaking, isNext, isViewer}: Props) => {
  const {isComplete, hasResponse, picture, preferredName} = turn
  const name = isViewer ? 'You' : preferredName.split(' ')[0]
  const turnStatus = isSpeaking ? 'now' : isNext ? 'next' : ''
  const isAnswered = isComplete && !isSpeaking
  const isReady = hasResponse && !isComplete && !isSpeaking
  return (
    <li className='flex w-16 flex-col items-center gap-1'>
      <div
        className={cn(
          'flex h-11 w-11 items-center justify-center rounded-md border border-hairline',
          isSpeaking && 'border-2 border-accent',
          isAnswered && 'bg-surface-well',
          isReady && 'border-grape-700 bg-grape-700'
        )}
      >
        {isReady ? (
          <>
            <Check className='text-white text-xl' />
            <span className='sr-only'>{`${preferredName} has an answer ready`}</span>
          </>
        ) : isAnswered ? (
          <>
            <RecordVoiceOver className='text-fg-muted text-xl' />
            <span className='sr-only'>{`${preferredName} answered`}</span>
          </>
        ) : (
          <Avatar picture={picture} alt={preferredName} className='h-8 w-8' />
        )}
      </div>
      <span
        title={preferredName}
        className={cn(
          'max-w-full truncate text-fg-secondary text-xs',
          (isSpeaking || isViewer) && 'font-semibold text-fg-primary'
        )}
      >
        {name}
      </span>
      <span className='min-h-4 text-[11px] text-fg-muted leading-4'>{turnStatus}</span>
    </li>
  )
}

export default IcebreakerTurnTile
