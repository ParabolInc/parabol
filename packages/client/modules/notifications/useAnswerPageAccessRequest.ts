import useAtmosphere from '../../hooks/useAtmosphere'
import {snackOnError} from '../../mutations/handlers/snackOnError'
import {useUpdatePageAccessMutation} from '../../mutations/useUpdatePageAccessMutation'

const useAnswerPageAccessRequest = (pageId: string, requesterId: string | null) => {
  const atmosphere = useAtmosphere()
  const [execute, submitting] = useUpdatePageAccessMutation()
  const answer = (role: 'viewer' | 'editor' | null, onRefused?: () => void) => {
    if (submitting || !requesterId) return
    execute({
      variables: {pageId, role, subjectType: 'user', subjectId: requesterId, unlinkApproved: false},
      onError: (error) => {
        snackOnError(atmosphere, 'answerPageAccessRequest')(error)
        onRefused?.()
      }
    })
  }
  return [answer, submitting] as const
}

export default useAnswerPageAccessRequest
