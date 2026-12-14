import MSTeamsSVG from '../../components/MSTeamsSVG'
import {cn} from '../../ui/cn'

interface Props {
  className?: string
}

const MSTeamsIcon = ({className}: Props) => (
  <span className={cn('flex size-6 [&>svg]:size-full', className)}>
    <MSTeamsSVG />
  </span>
)

export default MSTeamsIcon
