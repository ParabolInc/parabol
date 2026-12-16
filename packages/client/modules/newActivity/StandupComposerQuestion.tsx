import type {ReactNode, Ref} from 'react'
import {cn} from '../../ui/cn'

interface Props {
  ref?: Ref<HTMLDivElement>
  color: string
  question: ReactNode
  questionEnd?: ReactNode
  // as in the meeting, a template's only question gets a taller answer box
  isOnlyQuestion: boolean
  isFocused?: boolean
  children: ReactNode
}

// a question of the composer over its answer box, as TeamPromptAnswerEditor draws it
const StandupComposerQuestion = (props: Props) => {
  const {ref, color, question, questionEnd, isOnlyQuestion, isFocused, children} = props
  return (
    <div ref={ref} className='flex flex-col gap-1.5'>
      <div className='flex items-center gap-2 font-semibold text-[13px] text-fg-secondary'>
        <span className='size-2.5 shrink-0 rounded-full' style={{background: color}} />
        <div className='min-w-0 flex-1'>{question}</div>
        {questionEnd}
      </div>
      <div
        className={cn(
          'relative flex flex-col rounded-md border bg-surface-input transition-colors focus-within:border-accent',
          isOnlyQuestion ? 'min-h-[122px]' : 'min-h-[90px]',
          isFocused ? 'border-accent' : 'border-hairline-field'
        )}
      >
        {children}
      </div>
    </div>
  )
}

export default StandupComposerQuestion
