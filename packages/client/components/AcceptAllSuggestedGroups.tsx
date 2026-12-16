import graphql from 'babel-plugin-relay/macro'
import {useEffect, useRef} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {AcceptAllSuggestedGroups_meeting$key} from '~/__generated__/AcceptAllSuggestedGroups_meeting.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import useAcceptSuggestedGroupsMutation from '~/mutations/useAcceptSuggestedGroupsMutation'
import {Button} from '~/ui/Button/Button'
import planSuggestedGroupMerges, {
  type SuggestedGroupMerge
} from '~/utils/smartGroup/planSuggestedGroupMerges'

interface Props {
  meeting: AcceptAllSuggestedGroups_meeting$key
}

const AcceptAllSuggestedGroups = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment AcceptAllSuggestedGroups_meeting on RetrospectiveMeeting {
        id
        facilitatorUserId
        isSuggestedGroupingHidden
        suggestedGrouping {
          groups {
            id
            title
            reflectionIds
          }
        }
        reflectionGroups {
          id
          titleIsUserDefined
          sortOrder
          reflections {
            id
          }
        }
      }
    `,
    meetingRef
  )
  const atmosphere = useAtmosphere()
  const [execute, submitting] = useAcceptSuggestedGroupsMutation()
  const previewedGroupIdsRef = useRef<string[]>([])
  const {id: meetingId, facilitatorUserId, isSuggestedGroupingHidden, reflectionGroups} = meeting
  const isOffered = atmosphere.viewerId === facilitatorUserId && !isSuggestedGroupingHidden
  const merges = isOffered
    ? planSuggestedGroupMerges(meeting.suggestedGrouping?.groups ?? [], reflectionGroups)
    : []
  const canAcceptAll = merges.length > 1

  const previewMerges = (previewedMerges: SuggestedGroupMerge[]) => {
    const staleGroupIds = previewedGroupIdsRef.current
    previewedGroupIdsRef.current = previewedMerges.flatMap(({targetGroupId, sourceGroupIds}) => [
      targetGroupId,
      ...sourceGroupIds
    ])
    commitLocalUpdate(atmosphere, (store) => {
      for (const groupId of staleGroupIds) {
        store.get(groupId)?.setValue(null, 'acceptAllMergeNumber')
      }
      previewedMerges.forEach(({targetGroupId, sourceGroupIds}, idx) => {
        for (const groupId of [targetGroupId, ...sourceGroupIds]) {
          store.get(groupId)?.setValue(idx + 1, 'acceptAllMergeNumber')
        }
      })
    })
  }
  // A button that disappears under the pointer never hears the pointer leave
  useEffect(() => {
    if (canAcceptAll) return () => previewMerges([])
    return undefined
  }, [canAcceptAll])
  if (!canAcceptAll) return null

  return (
    <Button
      variant='outline'
      size='md'
      disabled={submitting}
      onMouseEnter={() => previewMerges(merges)}
      onMouseLeave={() => previewMerges([])}
      onFocus={() => previewMerges(merges)}
      onBlur={() => previewMerges([])}
      onClick={() => {
        previewMerges([])
        execute({variables: {meetingId}})
      }}
    >
      {submitting ? 'Grouping…' : 'Accept all'}
    </Button>
  )
}

export default AcceptAllSuggestedGroups
