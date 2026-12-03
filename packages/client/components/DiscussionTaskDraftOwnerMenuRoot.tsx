import {Suspense} from 'react'
import taskFooterUserAssigneeMenuQuery, {
  type TaskFooterUserAssigneeMenuQuery
} from '../__generated__/TaskFooterUserAssigneeMenuQuery.graphql'
import useQueryLoaderNow from '../hooks/useQueryLoaderNow'
import TaskFooterUserAssigneeMenu, {
  type AssigneeUser
} from '../modules/taskCard/components/TaskCardAssignMenu/TaskFooterUserAssigneeMenu'
import {Loader} from '../utils/relay/renderLoader'

interface Props {
  teamId: string
  ownerId: string
  onAssign: (user: AssigneeUser) => void
}

const DiscussionTaskDraftOwnerMenuRoot = (props: Props) => {
  const {teamId, ownerId, onAssign} = props
  const queryRef = useQueryLoaderNow<TaskFooterUserAssigneeMenuQuery>(
    taskFooterUserAssigneeMenuQuery,
    {teamId}
  )
  return (
    <Suspense fallback={<Loader />}>
      {queryRef && (
        <TaskFooterUserAssigneeMenu queryRef={queryRef} ownerId={ownerId} onAssign={onAssign} />
      )}
    </Suspense>
  )
}

export default DiscussionTaskDraftOwnerMenuRoot
