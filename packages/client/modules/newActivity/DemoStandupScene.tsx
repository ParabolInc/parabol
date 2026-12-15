import useTypedText from '../../hooks/useTypedText'
import DemoDiscussionDrawer from './DemoDiscussionDrawer'
import DemoStandupResponse from './DemoStandupResponse'
import DemoStandupTeamHeader from './DemoStandupTeamHeader'
import DemoStandupThread from './DemoStandupThread'
import DemoStandupWaiting from './DemoStandupWaiting'
import DemoThreadComposer from './DemoThreadComposer'
import {DEMO_PEOPLE, DEMO_REPLY} from './demoSampleData'
import {
  DEMO_STANDUP_COMMENT,
  DEMO_STANDUP_EARLY_POSTER,
  DEMO_STANDUP_LATE_POSTER,
  DEMO_STANDUP_TEMPLATE_NAME
} from './demoStandupSampleData'

interface Props {
  questions: readonly {question: string; color: string}[]
  templateName?: string
  step: number
}

const LATE_SHARE_STEP = 1
const COMMENT_STEP = 2
const TYPING_STEP = 3
const REPLY_STEP = 4

const DemoStandupScene = ({questions, templateName, step}: Props) => {
  const [typedReply] = useTypedText(step >= TYPING_STEP ? DEMO_REPLY : '', {initialText: ''})
  const comments = [
    {...DEMO_STANDUP_COMMENT, isShown: step >= COMMENT_STEP},
    {person: DEMO_PEOPLE[0], text: DEMO_REPLY, isShown: step >= REPLY_STEP}
  ]
  const shownComments = comments.filter(({isShown}) => isShown)
  return (
    <div className='flex h-full'>
      <div className='@container min-w-0 flex-1 overflow-hidden'>
        <div className='mx-[7%] my-4 flex flex-col items-center text-center'>
          <h1 className='m-0 font-normal text-[20px] leading-8'>
            {templateName ?? DEMO_STANDUP_TEMPLATE_NAME}
          </h1>
          <div className='text-[12px] text-fg-muted'>
            {questions.length > 1
              ? 'Your responses are visible to the team once you share them'
              : 'Your response is visible to the team once you share it'}
          </div>
        </div>
        <DemoStandupTeamHeader
          members={[
            {person: DEMO_STANDUP_EARLY_POSTER.person, hasShared: true},
            {person: DEMO_STANDUP_LATE_POSTER.person, hasShared: step >= LATE_SHARE_STEP}
          ]}
        />
        <div className='mx-auto grid w-full max-w-[1240px] @min-[900px]:grid-cols-2 gap-[28px_32px] px-[5%] py-4'>
          <DemoStandupResponse
            {...DEMO_STANDUP_EARLY_POSTER}
            questions={questions}
            repliers={shownComments.map(({person}) => person)}
            isSelected
          />
          {step >= LATE_SHARE_STEP ? (
            <DemoStandupResponse
              {...DEMO_STANDUP_LATE_POSTER}
              questions={questions}
              repliers={[]}
            />
          ) : (
            <DemoStandupWaiting person={DEMO_STANDUP_LATE_POSTER.person} />
          )}
        </div>
      </div>
      <DemoDiscussionDrawer
        tabs={['Discussion', 'Inspiration', 'Transcription']}
        commentCount={shownComments.length}
        taskCount={0}
      >
        <DemoStandupThread
          poster={DEMO_STANDUP_EARLY_POSTER}
          questions={questions}
          comments={comments}
        />
        <DemoThreadComposer draft={step === TYPING_STEP ? typedReply : ''} />
      </DemoDiscussionDrawer>
    </div>
  )
}

export default DemoStandupScene
