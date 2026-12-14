import SlackSVG from '../../components/SlackSVG'
import {cn} from '../../ui/cn'

interface Props {
  className?: string
}

const SlackIcon = ({className}: Props) => (
  <span className={cn('flex size-6 [&>svg]:size-full', className)}>
    <SlackSVG />
  </span>
)

export default SlackIcon
