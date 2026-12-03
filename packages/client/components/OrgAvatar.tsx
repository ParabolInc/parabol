import defaultOrgAvatar from '../styles/theme/images/avatar-organization.svg'
import DecorativeAvatar from './Avatar/DecorativeAvatar'

interface Props {
  picture?: string | null
  className?: string
}

const OrgAvatar = ({picture, className}: Props) => (
  <DecorativeAvatar picture={picture} fallbackImage={defaultOrgAvatar} className={className} />
)

export default OrgAvatar
