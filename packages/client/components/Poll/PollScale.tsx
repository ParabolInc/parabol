import {useId} from 'react'
import {cn} from '~/ui/cn'
import plural from '~/utils/plural'

const BAR_MAX_HEIGHT = 56
const BAR_MIN_HEIGHT = 4
const ONE_TO_FIVE_TITLES = '1,2,3,4,5'

interface Props {
  title: string
  options: readonly {id: string; title: string; voteCount: number | null}[]
  viewerOptionIds: readonly string[]
  isClosed: boolean
  isMultiple: boolean
  onVote: (optionId: string) => void
}

const PollScale = (props: Props) => {
  const {title, options, viewerOptionIds, isClosed, isMultiple, onVote} = props
  const countIdPrefix = useId()
  const hasResults = options.every(({voteCount}) => voteCount !== null)
  const maxCount = Math.max(...options.map(({voteCount}) => voteCount ?? 0))
  const hasEndLabels = options.map((option) => option.title).join(',') === ONE_TO_FIVE_TITLES
  return (
    <div className='flex flex-col gap-1.5'>
      <div
        role={isMultiple ? 'group' : 'radiogroup'}
        aria-label={title}
        className='grid auto-cols-fr grid-flow-col items-end gap-1.5'
      >
        {options.map((option, index) => {
          const countId = `${countIdPrefix}-count-${index}`
          const isSelected = viewerOptionIds.includes(option.id)
          const voteCount = option.voteCount ?? 0
          const barHeight =
            maxCount > 0
              ? Math.max(BAR_MIN_HEIGHT, Math.round((voteCount / maxCount) * BAR_MAX_HEIGHT))
              : BAR_MIN_HEIGHT
          return (
            <div key={option.id} className='flex min-w-0 flex-col gap-1'>
              {hasResults && (
                <>
                  <div aria-hidden className='flex h-14 items-end'>
                    <div
                      style={{height: barHeight}}
                      className={cn(
                        'w-full rounded-t',
                        isSelected ? 'bg-accent-strong' : 'bg-surface-hover'
                      )}
                    />
                  </div>
                  <div
                    id={countId}
                    className='text-center font-semibold text-[11px] text-fg-secondary tabular-nums leading-3.5'
                  >
                    {`${voteCount} ${plural(voteCount, 'vote')}`}
                  </div>
                </>
              )}
              <button
                type='button'
                role={isMultiple ? 'checkbox' : 'radio'}
                aria-checked={isSelected}
                aria-label={isSelected ? `${option.title}, your vote` : option.title}
                aria-describedby={hasResults ? countId : undefined}
                disabled={isClosed}
                onClick={() => onVote(option.id)}
                className={cn(
                  'flex h-9 items-center justify-center rounded-md border border-hairline-strong bg-surface-card text-[15px] text-fg-primary tabular-nums focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1',
                  isClosed ? 'cursor-default' : 'cursor-pointer hover:bg-surface-hover',
                  isSelected &&
                    'border-accent font-semibold text-accent-strong shadow-[inset_0_0_0_1px_var(--color-accent)]'
                )}
              >
                {option.title}
              </button>
            </div>
          )
        })}
      </div>
      {hasEndLabels && (
        <div className='flex justify-between text-[11px] text-fg-secondary leading-3.5'>
          <span>Not at all</span>
          <span>Very</span>
        </div>
      )}
    </div>
  )
}

export default PollScale
