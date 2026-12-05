import {Link} from '@tanstack/react-router'
import type {RefObject} from 'react'
import accentTextLinkClassName from '../../ui/accentTextLinkClassName'
import ArrowBack from '../../ui/icons/ArrowBack'
import plural from '../../utils/plural'

interface Props {
  idleMeetingCount: number
  headingRef: RefObject<HTMLHeadingElement | null>
}

const getIntro = (idleMeetingCount: number) => {
  if (idleMeetingCount === 0) return 'No open meetings have been idle for a month or more.'
  return `${idleMeetingCount} open ${plural(idleMeetingCount, 'meeting has', 'meetings have')} had no activity for a month or more. Ending one saves what was shared in it to its summary, the same as ending it in the meeting.`
}

const IdleMeetingsHeader = (props: Props) => {
  const {idleMeetingCount, headingRef} = props
  return (
    <>
      <div className='px-3 pt-5'>
        <Link to='/meetings' search={true} className={accentTextLinkClassName}>
          <ArrowBack className='text-base' />
          Activities
        </Link>
      </div>
      <div className='px-3 pt-2'>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className='m-0 font-semibold text-2xl text-fg-primary leading-8 outline-none'
        >
          End idle meetings
        </h1>
        <p className='m-0 mt-1 text-fg-secondary text-sm leading-5'>{getIntro(idleMeetingCount)}</p>
      </div>
    </>
  )
}

export default IdleMeetingsHeader
