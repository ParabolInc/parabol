import IdleMeetingsLink from './IdleMeetingsLink'

interface Props {
  isNowQuiet: boolean
  idleMeetingCount: number
}

const NowHeader = (props: Props) => {
  const {isNowQuiet, idleMeetingCount} = props
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4'>
      <h2 className='m-0 font-semibold text-[13px] text-fg-secondary uppercase leading-5 tracking-[.04em]'>
        Now
      </h2>
      {(isNowQuiet || idleMeetingCount > 0) && (
        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          {isNowQuiet && (
            <span className='text-fg-secondary text-sm leading-5'>
              Nothing is happening right now.
            </span>
          )}
          <IdleMeetingsLink idleMeetingCount={idleMeetingCount} />
        </div>
      )}
    </div>
  )
}

export default NowHeader
