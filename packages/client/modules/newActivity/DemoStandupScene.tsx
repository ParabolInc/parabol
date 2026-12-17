import {AnimatePresence} from 'motion/react'
import useTypedText from '../../hooks/useTypedText'
import DemoStandupComposer from './DemoStandupComposer'
import DemoStandupTeamUpdates from './DemoStandupTeamUpdates'
import {
  DEMO_STANDUP_VIEWER,
  type DemoStandupQuestion,
  getDemoStandupAnswers
} from './demoStandupSampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  step: number
}

const TYPING_STEP = 1
const SHARE_STEP = 2
const SHARED_STEP = 3

const DemoStandupScene = ({questions, step}: Props) => {
  const isTyping = step >= TYPING_STEP
  const answers = getDemoStandupAnswers(DEMO_STANDUP_VIEWER, questions.length)
  // one run of typing fills the boxes in order: each line break moves on to the next box
  const [typedText] = useTypedText(isTyping ? answers.join('\n') : '', {
    initialText: '',
    isInstant: !isTyping
  })
  const typedAnswers = typedText.split('\n')
  return (
    <AnimatePresence mode='wait' initial={false}>
      {step < SHARED_STEP ? (
        <DemoStandupComposer
          key='composer'
          questions={questions}
          typedAnswers={typedAnswers}
          focusedIdx={isTyping ? typedAnswers.length - 1 : null}
          isSharing={step === SHARE_STEP}
        />
      ) : (
        <DemoStandupTeamUpdates
          key='teamUpdates'
          questions={questions}
          replyCount={step - SHARED_STEP}
        />
      )}
    </AnimatePresence>
  )
}

export default DemoStandupScene
