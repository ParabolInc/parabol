import type {ReactNode} from 'react'
import LinearScale from '../../ui/icons/LinearScale'
import ThumbsUpDown from '../../ui/icons/ThumbsUpDown'

export const pollQuickStartClassName =
  'inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-hairline-strong bg-surface-input px-2.5 font-semibold text-fg-primary text-xs hover:bg-surface-hover disabled:cursor-default disabled:opacity-50 md:h-[26px]'

const YES_NO_CHOICES = ['Yes', 'No']
const ONE_TO_FIVE_CHOICES = ['1', '2', '3', '4', '5']

interface Props {
  isDraftBlank: boolean
  onPick: (options: string[]) => void
  suggestSlot: ReactNode
}

const PollDraftQuickStarts = (props: Props) => {
  const {isDraftBlank, onPick, suggestSlot} = props
  return (
    <div className='flex flex-wrap items-center gap-1.5'>
      {isDraftBlank && (
        <>
          <span className='mr-0.5 text-fg-secondary text-xs'>Start from</span>
          <button
            type='button'
            className={pollQuickStartClassName}
            onClick={() => onPick(YES_NO_CHOICES)}
          >
            <ThumbsUpDown className='h-3.5 w-3.5 text-fg-secondary' />
            Yes or no
          </button>
          <button
            type='button'
            className={pollQuickStartClassName}
            onClick={() => onPick(ONE_TO_FIVE_CHOICES)}
          >
            <LinearScale className='h-3.5 w-3.5 text-fg-secondary' />1 to 5
          </button>
        </>
      )}
      {suggestSlot}
    </div>
  )
}

export default PollDraftQuickStarts
