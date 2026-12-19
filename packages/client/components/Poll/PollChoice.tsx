import {cn} from '~/ui/cn'
import {Check} from '~/ui/icons'
import Avatar from '../Avatar/Avatar'

const MAX_SHOWN_VOTERS = 4

interface Props {
  label: string
  isSelected: boolean
  role: 'radio' | 'checkbox'
  voteCount: number | null
  totalVotes: number
  voters: readonly {id: string; picture: string; preferredName: string}[] | null
  isWinner: boolean
  isDimmed: boolean
  isClosed: boolean
  onVote: () => void
}

const PollChoice = (props: Props) => {
  const {label, isSelected, role, voteCount, totalVotes, voters, isWinner, isDimmed, isClosed} =
    props
  const {onVote} = props
  const hasResults = voteCount !== null
  const percent = hasResults && totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0
  const resultText = role === 'checkbox' ? `${voteCount} of ${totalVotes}` : `${percent}%`
  return (
    <button
      type='button'
      role={role}
      aria-checked={isSelected}
      disabled={isClosed}
      onClick={onVote}
      className={cn(
        'relative flex min-h-10 w-full items-center gap-2.5 overflow-hidden rounded-md border border-hairline-strong bg-surface-card px-2.5 py-2 text-left text-fg-primary text-sm leading-5 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1',
        isClosed ? 'cursor-default' : 'cursor-pointer hover:bg-surface-hover',
        isSelected && 'border-accent shadow-[inset_0_0_0_1px_var(--color-accent)]',
        isDimmed && 'text-fg-secondary'
      )}
    >
      {hasResults && (
        <span
          aria-hidden
          style={{width: `${percent}%`}}
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 rounded-l-[5px]',
            isWinner
              ? 'bg-jade-500/16 dark:bg-jade-400/22'
              : isSelected
                ? 'bg-accent/16 dark:bg-accent/26'
                : 'bg-surface-hover'
          )}
        />
      )}
      <span
        className={cn(
          'relative inline-flex size-4.5 shrink-0 items-center justify-center border-[1.5px] text-white dark:text-grape-950',
          role === 'checkbox' ? 'rounded-sm' : 'rounded-full',
          isSelected ? 'border-accent bg-accent' : 'border-hairline-control bg-surface-input'
        )}
      >
        {isSelected && <Check className='text-[14px]' />}
      </span>
      <span className='relative flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-2.5 gap-y-1'>
        <span
          style={{flexBasis: `min(${label.length}ch, 10rem)`}}
          className={cn('wrap-anywhere min-w-0 grow', (isSelected || isWinner) && 'font-semibold')}
        >
          {label}
          {isWinner && <span className='sr-only'>, most votes</span>}
        </span>
        {hasResults && (
          <span className='inline-flex shrink-0 items-center gap-2 text-fg-secondary text-xs tabular-nums'>
            {voters && voters.length > 0 && (
              <span className='inline-flex items-center'>
                {voters.slice(0, MAX_SHOWN_VOTERS).map(({id, picture, preferredName}) => (
                  <Avatar
                    key={id}
                    picture={picture}
                    alt={preferredName}
                    className='-ml-1.25 size-5 ring-2 ring-surface-card first:ml-0'
                  />
                ))}
                {voters.length > MAX_SHOWN_VOTERS && (
                  <span aria-hidden className='ml-1 font-semibold'>
                    {`+${voters.length - MAX_SHOWN_VOTERS}`}
                  </span>
                )}
              </span>
            )}
            <span
              className={cn(
                'min-w-8 text-right',
                isDimmed ? 'text-fg-secondary' : 'font-semibold text-fg-primary'
              )}
            >
              {resultText}
            </span>
          </span>
        )}
      </span>
    </button>
  )
}

export default PollChoice
