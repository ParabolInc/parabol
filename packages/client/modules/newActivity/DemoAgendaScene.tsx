import useTypedText from '../../hooks/useTypedText'
import DemoAgendaSidebar from './DemoAgendaSidebar'
import DemoAvatar from './DemoAvatar'
import DemoDiscussionDrawer from './DemoDiscussionDrawer'
import DemoThread from './DemoThread'
import DemoThreadComposer from './DemoThreadComposer'
import {DEMO_AGENDA_COMMENT, DEMO_AGENDA_TASK, DEMO_AGENDA_TOPIC} from './demoAgendaSampleData'

interface Props {
  step: number
}

const TYPING_STEP = 1
const COMMENT_STEP = 2
const TASK_STEP = 3

const DemoAgendaScene = ({step}: Props) => {
  const [typedComment] = useTypedText(step >= TYPING_STEP ? DEMO_AGENDA_COMMENT.text : '', {
    initialText: ''
  })
  const {content, owner} = DEMO_AGENDA_TOPIC
  const isCommentShown = step >= COMMENT_STEP
  const isTaskShown = step >= TASK_STEP
  return (
    <div className='@container flex h-full'>
      <DemoAgendaSidebar />
      <div className='flex min-w-0 flex-1 flex-col items-center justify-center px-4'>
        <div className='mx-auto flex items-center'>
          <DemoAvatar person={owner} className='size-16 text-2xl' />
          <div className='ml-4 min-w-0 text-left font-semibold text-[24px] text-fg-primary leading-[1.25]'>
            {content}
          </div>
        </div>
        <div className='mt-4 mb-0 text-[13px] text-fg-primary vote-phase:text-[15px] leading-normal'>
          {owner.name}, what do you need?
        </div>
      </div>
      <DemoDiscussionDrawer
        tabs={['Discussion', 'Transcription']}
        commentCount={isCommentShown ? 1 : 0}
        taskCount={isTaskShown ? 1 : 0}
      >
        <DemoThread
          comment={DEMO_AGENDA_COMMENT}
          task={DEMO_AGENDA_TASK}
          isCommentShown={isCommentShown}
          isTaskShown={isTaskShown}
        />
        <DemoThreadComposer draft={step === TYPING_STEP ? typedComment : ''} />
      </DemoDiscussionDrawer>
    </div>
  )
}

export default DemoAgendaScene
