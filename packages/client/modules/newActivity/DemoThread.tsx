import {motion} from 'motion/react'
import EmptyDiscussionIllustration from '../../../../static/images/illustrations/discussions.png'
import {cn} from '../../ui/cn'
import DemoCursor from './DemoCursor'
import DemoTaskCard from './DemoTaskCard'
import DemoThreadComment from './DemoThreadComment'
import type {DemoPerson} from './demoSampleData'

interface Props {
  // the viewer's own comment
  comment: {person: DemoPerson; text: string}
  task: {creator: DemoPerson; assignee: DemoPerson; content: string}
  isCommentShown: boolean
  isTaskShown: boolean
  // the task's creator points at it as it arrives
  isTaskPointedAt?: boolean
}

// a topic's thread: empty until the first comment, then a comment and a task over the composer
const DemoThread = ({comment, task, isCommentShown, isTaskShown, isTaskPointedAt}: Props) =>
  isCommentShown ? (
    <div className='flex min-h-0 flex-1 flex-col justify-end overflow-hidden'>
      <motion.div initial={{opacity: 0, y: 8}} animate={{opacity: 1, y: 0}}>
        <DemoThreadComment person={comment.person} subtitle='Just now' isViewer>
          <div className='py-0.5 pr-4 text-sm leading-5'>{comment.text}</div>
        </DemoThreadComment>
      </motion.div>
      <motion.div
        className={cn(!isTaskShown && 'invisible')}
        initial={false}
        animate={{opacity: isTaskShown ? 1 : 0}}
      >
        <DemoThreadComment person={task.creator} subtitle='added a Task' isTask>
          <div className='relative py-2'>
            {isTaskPointedAt && <DemoCursor person={task.creator} className='top-14 left-40' />}
            <DemoTaskCard
              text={task.content}
              status='active'
              owner={task.assignee}
              createdLabel='Created just now'
              className='min-w-64 max-w-74'
            />
          </div>
        </DemoThreadComment>
      </motion.div>
    </div>
  ) : (
    <div className='flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden'>
      <div className='m-auto flex min-h-0 flex-col px-6 py-3'>
        <div className='mx-auto my-[14px] w-[260px] text-center'>
          <img
            className='h-auto w-4/5 dark:brightness-[.94]'
            alt=''
            src={EmptyDiscussionIllustration}
          />
        </div>
        <div className='text-center text-fg-secondary text-sm leading-5'>
          Start the conversation or add takeaway task cards to capture next steps.
        </div>
      </div>
      <div className='h-9 w-full' />
    </div>
  )

export default DemoThread
