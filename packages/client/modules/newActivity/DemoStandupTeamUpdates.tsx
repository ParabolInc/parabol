import {motion} from 'motion/react'
import DemoDiscussionDrawer from './DemoDiscussionDrawer'
import DemoStandupResponse from './DemoStandupResponse'
import DemoStandupThread from './DemoStandupThread'
import DemoThreadComposer from './DemoThreadComposer'
import {
  DEMO_STANDUP_REPLIES,
  DEMO_STANDUP_TEAMMATE,
  DEMO_STANDUP_VIEWER,
  type DemoStandupQuestion,
  getDemoStandupAnswers
} from './demoStandupSampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  replyCount: number
}

// The viewer's shared update above a teammate's, then the discussion drawer slides in over the
// space it keeps, so the updates never move
const DemoStandupTeamUpdates = ({questions, replyCount}: Props) => {
  const viewer = {
    ...DEMO_STANDUP_VIEWER,
    answers: getDemoStandupAnswers(DEMO_STANDUP_VIEWER, questions.length)
  }
  const teammateAnswers = getDemoStandupAnswers(DEMO_STANDUP_TEAMMATE, questions.length)
  const comments = DEMO_STANDUP_REPLIES.map((reply, idx) => ({...reply, isShown: idx < replyCount}))
  const repliers = comments.filter(({isShown}) => isShown).map(({person}) => person)
  return (
    <motion.div
      className='flex h-full'
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: 0.3}}
    >
      <div className='grid min-w-0 flex-1 content-start gap-7 overflow-hidden px-8 py-4'>
        <DemoStandupResponse {...viewer} questions={questions} repliers={repliers} isSelected />
        <DemoStandupResponse
          {...DEMO_STANDUP_TEAMMATE}
          answers={teammateAnswers}
          questions={questions}
          repliers={[]}
        />
      </div>
      <div className='relative w-[360px] shrink-0'>
        <motion.div
          className='absolute inset-0 flex'
          initial={{x: '105%'}}
          animate={{x: 0}}
          transition={{delay: 0.5, duration: 0.35, ease: 'easeOut'}}
        >
          <DemoDiscussionDrawer
            tabs={['Discussion', 'Inspiration', 'Transcription']}
            commentCount={repliers.length}
            taskCount={0}
          >
            <DemoStandupThread poster={viewer} questions={questions} comments={comments} />
            <DemoThreadComposer draft='' />
          </DemoDiscussionDrawer>
        </motion.div>
      </div>
    </motion.div>
  )
}

export default DemoStandupTeamUpdates
