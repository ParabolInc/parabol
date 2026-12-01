import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {useFragment} from 'react-relay'
import {Tooltip} from '~/ui/Tooltip/Tooltip'
import {TooltipContent} from '~/ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '~/ui/Tooltip/TooltipTrigger'
import type {TaskFooterUserAssignee_task$key} from '../../../../__generated__/TaskFooterUserAssignee_task.graphql'
import type {UseTaskChild} from '../../../../hooks/useTaskChildFocus'
import {Menu} from '../../../../ui/Menu/Menu'
import {MenuContent} from '../../../../ui/Menu/MenuContent'
import lazyPreload from '../../../../utils/lazyPreload'
import TaskOwnerButton from './TaskOwnerButton'

interface Props {
  area: string
  canAssign: boolean
  isCardActive: boolean
  task: TaskFooterUserAssignee_task$key
  useTaskChild: UseTaskChild
}

const TaskFooterUserAssigneeMenuRoot = lazyPreload(
  () =>
    import(
      /* webpackChunkName: 'TaskFooterUserAssigneeMenuRoot' */ '../TaskFooterUserAssigneeMenuRoot'
    )
)

const TaskFooterUserAssignee = (props: Props) => {
  const {area, canAssign, isCardActive, task: taskRef, useTaskChild} = props
  const task = useFragment(
    graphql`
      fragment TaskFooterUserAssignee_task on Task {
        ...TaskFooterUserAssigneeMenuRoot_task
        user {
          picture
          preferredName
        }
        team {
          name
        }
      }
    `,
    taskRef
  )
  const {user} = task
  const trigger = (
    <TaskOwnerButton
      owner={user ?? null}
      canAssign={canAssign}
      hasCaret={canAssign && isCardActive}
      onMouseEnter={TaskFooterUserAssigneeMenuRoot.preload}
    />
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className='inline-flex w-full'>
          {canAssign ? (
            <Menu trigger={trigger}>
              <MenuContent align='start'>
                <Suspense fallback={null}>
                  <TaskFooterUserAssigneeMenuRoot
                    task={task}
                    area={area}
                    useTaskChild={useTaskChild}
                  />
                </Suspense>
              </MenuContent>
            </Menu>
          ) : (
            trigger
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent side='bottom'>Reassign Responsibility</TooltipContent>
    </Tooltip>
  )
}

export default TaskFooterUserAssignee
