import type {ReactNode} from 'react'
import {cn} from '../../../../ui/cn'

interface Props {
  children: ReactNode
  reactions: ReactNode
  className?: string
}

// the answer and the reactions to it share one card, so reactions read as part of the answer
const IcebreakerAnswerCard = ({children, reactions, className}: Props) => (
  <div
    className={cn(
      'flex w-full flex-col gap-2 rounded-xl border border-hairline bg-surface-card p-2.5 shadow-sm',
      className
    )}
  >
    {children}
    {reactions && <div className='border-hairline border-t pt-2'>{reactions}</div>}
  </div>
)

export default IcebreakerAnswerCard
