import relativeDate from '../../utils/date/relativeDate'
import makeDateString from '../../utils/makeDateString'
import IdleMeetingCell from './IdleMeetingCell'

interface Props {
  updatedAt: string | null | undefined
}

const IdleMeetingLastActivity = (props: Props) => {
  const {updatedAt} = props
  return (
    <IdleMeetingCell phoneLabel='Last activity'>
      {updatedAt && (
        <span className='text-fg-secondary' title={`Last activity ${makeDateString(updatedAt)}`}>
          {relativeDate(updatedAt)}
        </span>
      )}
    </IdleMeetingCell>
  )
}

export default IdleMeetingLastActivity
