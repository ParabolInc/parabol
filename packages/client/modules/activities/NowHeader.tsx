import type {RefObject} from 'react'
import IdleMeetingsLink from './IdleMeetingsLink'

interface Props {
  isNowQuiet: boolean
  idleMeetingCount: number
  isIdleLinkShown: boolean
  headingRef: RefObject<HTMLHeadingElement | null>
}

const NowHeader = (props: Props) => {
  const {isNowQuiet, idleMeetingCount, isIdleLinkShown, headingRef} = props
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4'>
      <h2
        ref={headingRef}
        tabIndex={-1}
        className='m-0 font-semibold text-[13px] text-fg-secondary uppercase leading-5 tracking-[.04em] outline-none'
      >
        Now
      </h2>
      {(isNowQuiet || isIdleLinkShown) && (
        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          {isNowQuiet && (
            <span className='text-fg-secondary text-sm leading-5'>
              Nothing is happening right now.
            </span>
          )}
          {isIdleLinkShown && <IdleMeetingsLink idleMeetingCount={idleMeetingCount} />}
        </div>
      )}
    </div>
  )
}

export default NowHeader
