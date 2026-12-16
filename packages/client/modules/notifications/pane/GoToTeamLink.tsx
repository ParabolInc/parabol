import {Link} from '@tanstack/react-router'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import paneButtonLabelWrapClassName from './paneButtonLabelWrapClassName'

interface Props {
  teamId: string
  teamName: string
}

const GoToTeamLink = ({teamId, teamName}: Props) => (
  <Button
    asChild
    variant='outline'
    size='md'
    className={cn(focusOutlineClassName, paneButtonLabelWrapClassName)}
  >
    <Link to='/team/$teamId' params={{teamId}} preload={false}>
      Go to {teamName}
    </Link>
  </Button>
)

export default GoToTeamLink
