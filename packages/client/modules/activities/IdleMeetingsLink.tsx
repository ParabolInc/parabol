import {Link} from '@tanstack/react-router'
import Schedule from '../../ui/icons/Schedule'
import plural from '../../utils/plural'
import idleLinkClassName from './idleLinkClassName'

interface Props {
  idleMeetingCount: number
}

const IdleMeetingsLink = (props: Props) => {
  const {idleMeetingCount} = props
  if (idleMeetingCount === 0) return null
  return (
    <Link to='/meetings/idle' search={true} className={idleLinkClassName}>
      <Schedule className='text-base' />
      {`${idleMeetingCount} idle open ${plural(idleMeetingCount, 'meeting')} · Review`}
    </Link>
  )
}

export default IdleMeetingsLink
