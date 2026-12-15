import CircularProgress from '../../components/CircularProgress'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Check} from '../../ui/icons'

interface Props {
  votePercent: number
}

const DemoPokerRevealButton = ({votePercent}: Props) => {
  const allVotesIn = votePercent >= 1
  return (
    <Button
      asChild
      variant='raised'
      size='sm'
      className='h-14 cursor-default bg-surface-card font-semibold text-fg-secondary text-sm'
    >
      <span>
        <span className='relative flex size-11 items-center justify-center'>
          <CircularProgress
            className='z-[1]'
            radius={22}
            thickness={4}
            stroke='var(--color-jade-400)'
            progress={votePercent}
          />
          <span
            className={cn(
              'absolute flex size-10 items-center justify-center rounded-full border border-[rgba(130,128,154,0.2)] shadow-[0px_0px_2px_rgba(68,66,88,0.14),0px_2px_2px_rgba(68,66,88,0.12),0px_1px_3px_rgba(68,66,88,0.2)] transition-colors [&_svg]:fill-current [&_svg]:stroke-1 [&_svg]:stroke-current',
              allVotesIn ? 'text-jade-400' : 'text-fg-muted'
            )}
          >
            <Check />
          </span>
        </span>
        <span className={cn('pl-2 transition-colors', allVotesIn ? 'text-jade-400' : '')}>
          Reveal Votes
        </span>
      </span>
    </Button>
  )
}

export default DemoPokerRevealButton
