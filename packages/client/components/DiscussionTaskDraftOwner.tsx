import {Suspense, useRef} from 'react'
import type {AssigneeUser} from '../modules/taskCard/components/TaskCardAssignMenu/TaskFooterUserAssigneeMenu'
import TaskOwnerButton from '../modules/taskCard/components/TaskCardFooter/TaskOwnerButton'
import {Menu} from '../ui/Menu/Menu'
import {MenuContent} from '../ui/Menu/MenuContent'
import {Tooltip} from '../ui/Tooltip/Tooltip'
import {TooltipContent} from '../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../ui/Tooltip/TooltipTrigger'
import DiscussionTaskDraftOwnerMenuRoot from './DiscussionTaskDraftOwnerMenuRoot'

interface Props {
  owner: AssigneeUser
  teamId: string
  onChange: (owner: AssigneeUser) => void
  onAssigned: () => void
}

const DiscussionTaskDraftOwner = (props: Props) => {
  const {owner, teamId, onChange, onAssigned} = props
  const isAssignedRef = useRef(false)
  const assign = (user: AssigneeUser) => {
    isAssignedRef.current = true
    onChange(user)
  }
  const returnFocus = (event: Event) => {
    if (!isAssignedRef.current) return
    isAssignedRef.current = false
    event.preventDefault()
    onAssigned()
  }
  return (
    <Tooltip>
      <Menu
        trigger={
          <TooltipTrigger asChild>
            <TaskOwnerButton
              owner={owner}
              canAssign
              hasCaret
              aria-label={`Assign this task to a teammate, currently ${owner.preferredName}`}
            />
          </TooltipTrigger>
        }
      >
        <MenuContent align='start' onCloseAutoFocus={returnFocus}>
          <Suspense fallback={null}>
            <DiscussionTaskDraftOwnerMenuRoot
              teamId={teamId}
              ownerId={owner.id}
              onAssign={assign}
            />
          </Suspense>
        </MenuContent>
      </Menu>
      <TooltipContent side='bottom'>Reassign Responsibility</TooltipContent>
    </Tooltip>
  )
}

export default DiscussionTaskDraftOwner
