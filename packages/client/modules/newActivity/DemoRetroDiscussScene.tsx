import useTypedText from '../../hooks/useTypedText'
import {ThumbUp} from '../../ui/icons'
import DemoDiscussionDrawer from './DemoDiscussionDrawer'
import DemoReflectionCard from './DemoReflectionCard'
import DemoThread from './DemoThread'
import DemoThreadComposer from './DemoThreadComposer'
import type {DemoRetroColumn} from './demoRetroColumns'
import {DEMO_PEOPLE, DEMO_RETRO} from './demoSampleData'

interface Props {
  columns: readonly DemoRetroColumn[]
  step: number
}

const TOPIC_VOTES = 7
const TYPING_STEP = 1
const COMMENT_STEP = 2
const TASK_STEP = 3

// you write a comment (1) and send it (2), then Sam adds a task (3)
const DemoRetroDiscussScene = ({columns, step}: Props) => {
  const [draft] = useTypedText(step >= TYPING_STEP ? DEMO_RETRO.comment : '', {initialText: ''})
  const topicCards = [
    {text: DEMO_RETRO.theirs, color: columns[0]?.color, reactions: ['👍 2']},
    {text: DEMO_RETRO.cards[1]!, color: columns[1]?.color ?? columns[0]?.color, reactions: []}
  ]
  const isCommentShown = step >= COMMENT_STEP
  const isTaskShown = step >= TASK_STEP
  return (
    <div className='flex h-full'>
      <div className='min-w-0 flex-1 overflow-hidden px-6 py-8'>
        <div className='flex items-center justify-center gap-3'>
          <h3 className='m-0 font-normal text-2xl text-fg-primary leading-8'>
            “{DEMO_RETRO.topic}”
          </h3>
          <span className='flex items-center gap-1 rounded-full bg-surface-well px-2.5 py-0.5 font-semibold text-accent text-base'>
            <ThumbUp className='text-[18px]' />
            {TOPIC_VOTES}
          </span>
        </div>
        <span className='mt-6 block font-semibold text-fg-primary text-xs'>
          {topicCards.length} Reflections
        </span>
        <div className='mt-3 flex flex-wrap gap-3'>
          {topicCards.map(({text, color, reactions}) => (
            <DemoReflectionCard key={text} text={text} color={color} reactions={reactions} />
          ))}
        </div>
      </div>
      <DemoDiscussionDrawer
        tabs={['Discussion', 'Transcription', 'Settings']}
        commentCount={isCommentShown ? 1 : 0}
        taskCount={isTaskShown ? 1 : 0}
      >
        <DemoThread
          comment={{person: DEMO_PEOPLE[0], text: DEMO_RETRO.comment}}
          task={{creator: DEMO_PEOPLE[2], assignee: DEMO_PEOPLE[2], content: DEMO_RETRO.task}}
          isCommentShown={isCommentShown}
          isTaskShown={isTaskShown}
          isTaskPointedAt={step === TASK_STEP}
        />
        <DemoThreadComposer draft={step === TYPING_STEP ? draft : ''} />
      </DemoDiscussionDrawer>
    </div>
  )
}

export default DemoRetroDiscussScene
