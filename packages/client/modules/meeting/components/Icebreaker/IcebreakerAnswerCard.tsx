import type {ReactNode} from 'react'
import {cn} from '../../../../ui/cn'

interface Props {
  children: ReactNode
  className?: string
}

const IcebreakerAnswerCard = ({children, className}: Props) => (
  <div
    className={cn(
      'flex w-full flex-col gap-2 rounded-xl border border-hairline bg-surface-card p-2.5 shadow-sm',
      className
    )}
  >
    {children}
  </div>
)

export default IcebreakerAnswerCard
