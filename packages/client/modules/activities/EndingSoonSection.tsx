import {AnimatePresence} from 'motion/react'
import {useId} from 'react'
import MeetingCard from '../../components/MeetingCard'
import type {NowMeeting} from './getNowCards'
import sectionHeadingClassName from './sectionHeadingClassName'

interface Props {
  endingSoonMeetings: readonly NowMeeting[]
}

const EndingSoonSection = (props: Props) => {
  const {endingSoonMeetings} = props
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4'>
        <h2 id={headingId} className={sectionHeadingClassName}>
          Ending soon
        </h2>
        <span className='text-fg-secondary text-sm leading-5'>
          Parabol ends each of these on the date shown unless someone does something in it. Opening
          one isn’t enough.
        </span>
      </div>
      <div className='relative flex flex-wrap px-2'>
        <AnimatePresence initial={false}>
          {endingSoonMeetings.map((meeting) => (
            <MeetingCard key={meeting.id} meeting={meeting} showViewerTurn />
          ))}
        </AnimatePresence>
      </div>
    </section>
  )
}

export default EndingSoonSection
