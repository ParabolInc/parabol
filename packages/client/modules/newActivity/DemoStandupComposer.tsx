import {motion, useReducedMotion} from 'motion/react'
import {useEffect, useRef} from 'react'
import {Check} from '../../ui/icons'
import DemoStandupAnswerText from './DemoStandupAnswerText'
import DemoStandupShareButton from './DemoStandupShareButton'
import type {DemoStandupQuestion} from './demoStandupSampleData'
import StandupComposer from './StandupComposer'
import StandupComposerQuestion from './StandupComposerQuestion'

interface Props {
  questions: readonly DemoStandupQuestion[]
  typedAnswers: readonly string[]
  focusedIdx: number | null
  isSharing: boolean
}

const VIEW_MARGIN = 16

const DemoStandupComposer = (props: Props) => {
  const {questions, typedAnswers, focusedIdx, isSharing} = props
  const scrollRef = useRef<HTMLDivElement>(null)
  const focusedRef = useRef<HTMLDivElement>(null)
  const isReducedMotion = useReducedMotion()
  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    if (focusedIdx === null && !isSharing) {
      container.scrollTo({top: 0})
      return
    }
    const behavior = isReducedMotion ? 'auto' : 'smooth'
    if (isSharing) {
      container.scrollTo({top: container.scrollHeight, behavior})
      return
    }
    const focusedBottom = focusedRef.current?.getBoundingClientRect().bottom
    if (focusedBottom === undefined) return
    const overflow = focusedBottom + VIEW_MARGIN - container.getBoundingClientRect().bottom
    if (overflow > 0) container.scrollBy({top: overflow, behavior})
  }, [focusedIdx, isSharing])
  return (
    <motion.div ref={scrollRef} className='h-full overflow-hidden' exit={{opacity: 0}}>
      <StandupComposer
        shareButton={
          <DemoStandupShareButton
            questionCount={questions.length}
            isEnabled={!!typedAnswers[0]}
            isPressed={isSharing}
          />
        }
      >
        {questions.map(({question, description, color}, idx) => {
          const typed = typedAnswers[idx] ?? ''
          const isFocused = idx === focusedIdx
          return (
            <StandupComposerQuestion
              key={question}
              ref={isFocused ? focusedRef : undefined}
              color={color}
              question={question}
              isOnlyQuestion={questions.length === 1}
              questionEnd={
                typed && <Check className='size-4 text-jade-600' aria-label='Answered' />
              }
              isFocused={isFocused}
            >
              <DemoStandupAnswerText
                description={description}
                typed={typed}
                isFocused={isFocused}
              />
            </StandupComposerQuestion>
          )
        })}
      </StandupComposer>
    </motion.div>
  )
}

export default DemoStandupComposer
