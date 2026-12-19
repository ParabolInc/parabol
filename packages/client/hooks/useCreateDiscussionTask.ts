import {useState} from 'react'
import CreateTaskMutation from '../mutations/CreateTaskMutation'
import {snackOnError} from '../mutations/handlers/snackOnError'
import dndNoise from '../utils/dndNoise'
import useAtmosphere from './useAtmosphere'

interface DiscussionTaskFields {
  content?: string
  userId?: string
  threadParentId: string | null | undefined
  threadSortOrder: number
}

const useCreateDiscussionTask = (discussionId: string, meetingId: string, teamId: string) => {
  const atmosphere = useAtmosphere()
  const [isCreating, setIsCreating] = useState(false)
  const createDiscussionTask = (fields: DiscussionTaskFields) => {
    const {content, userId = atmosphere.viewerId, threadParentId, threadSortOrder} = fields
    const newTask = {
      status: 'active',
      sortOrder: dndNoise(),
      content,
      discussionId,
      meetingId,
      threadParentId,
      threadSortOrder,
      userId,
      teamId
    } as const
    setIsCreating(true)
    const showError = snackOnError(atmosphere)
    CreateTaskMutation(
      atmosphere,
      {newTask},
      {
        onCompleted: () => setIsCreating(false),
        onError: (error) => {
          setIsCreating(false)
          showError(error)
        }
      }
    )
  }
  return [createDiscussionTask, isCreating] as const
}

export default useCreateDiscussionTask
