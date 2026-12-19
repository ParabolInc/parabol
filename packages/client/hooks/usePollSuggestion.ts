import {useRef, useState} from 'react'
import {snackOnError} from '../mutations/handlers/snackOnError'
import useSuggestPollMutation from '../mutations/useSuggestPollMutation'
import type {PollSuggestion} from '../utils/polls/mergePollSuggestion'
import useAtmosphere from './useAtmosphere'

const usePollSuggestion = (
  discussionId: string,
  onSuggest: (suggestion: PollSuggestion) => void
) => {
  const atmosphere = useAtmosphere()
  const [suggestPoll] = useSuggestPollMutation()
  const pendingDiscussionIdsRef = useRef(new Set<string>())
  const [pendingDiscussionIds, setPendingDiscussionIds] = useState<ReadonlySet<string>>(
    () => new Set()
  )
  const setPending = (requestedDiscussionId: string, isPending: boolean) => {
    const pendingIds = pendingDiscussionIdsRef.current
    if (isPending) pendingIds.add(requestedDiscussionId)
    else pendingIds.delete(requestedDiscussionId)
    setPendingDiscussionIds(new Set(pendingIds))
  }
  const suggest = () => {
    if (pendingDiscussionIdsRef.current.has(discussionId)) return
    const requestedDiscussionId = discussionId
    const showError = snackOnError(atmosphere, 'suggestPollError')
    setPending(requestedDiscussionId, true)
    suggestPoll({
      variables: {discussionId: requestedDiscussionId},
      onCompleted: ({suggestPoll: suggestion}) => {
        setPending(requestedDiscussionId, false)
        onSuggest(suggestion)
      },
      onError: (error) => {
        setPending(requestedDiscussionId, false)
        showError(error)
      }
    })
  }
  return [suggest, pendingDiscussionIds.has(discussionId)] as const
}

export default usePollSuggestion
