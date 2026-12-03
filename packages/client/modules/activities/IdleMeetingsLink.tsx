import {Link} from '@tanstack/react-router'
import Schedule from '../../ui/icons/Schedule'
import plural from '../../utils/plural'

interface Props {
  idleMeetingCount: number
}

const IdleMeetingsLink = (props: Props) => {
  const {idleMeetingCount} = props
  if (idleMeetingCount === 0) return null
  return (
    <Link
      to='/meetings/idle'
      search={true}
      className='inline-flex items-center gap-1 rounded-xs font-semibold text-accent-strong text-sm leading-5 hover:underline focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'
    >
      <Schedule className='text-base' />
      {`${idleMeetingCount} idle open ${plural(idleMeetingCount, 'meeting')} · Review`}
    </Link>
  )
}

export default IdleMeetingsLink
