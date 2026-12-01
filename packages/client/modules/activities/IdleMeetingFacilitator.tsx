import useAtmosphere from '../../hooks/useAtmosphere'
import {Avatar} from '../../ui/Avatar/Avatar'
import {AvatarImage} from '../../ui/Avatar/AvatarImage'
import IdleMeetingCell from './IdleMeetingCell'

interface Props {
  facilitatorUserId: string
  picture: string | undefined
  preferredName: string | undefined
}

const IdleMeetingFacilitator = (props: Props) => {
  const {facilitatorUserId, picture, preferredName} = props
  const {viewerId} = useAtmosphere()
  const facilitatorName = facilitatorUserId === viewerId ? 'You' : preferredName
  return (
    <IdleMeetingCell phoneLabel='Facilitator'>
      <span className='flex min-w-0 items-center gap-2'>
        <Avatar className='size-6'>
          <AvatarImage src={picture} alt='' />
        </Avatar>
        <span className='truncate' title={facilitatorName}>
          {facilitatorName}
        </span>
      </span>
    </IdleMeetingCell>
  )
}

export default IdleMeetingFacilitator
