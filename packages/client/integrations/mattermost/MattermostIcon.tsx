import MattermostSVG from '../../components/MattermostSVG'
import {cn} from '../../ui/cn'

interface Props {
  className?: string
}

const MattermostIcon = ({className}: Props) => (
  <span className={cn('flex size-6 [&>svg]:size-full [&_path]:fill-current', className)}>
    <MattermostSVG />
  </span>
)

export default MattermostIcon
