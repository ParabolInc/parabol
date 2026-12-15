import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {
  NavigateMeetingMutation_meeting$data,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/NavigateMeetingMutation_meeting.graphql'
import type {NavigateMeetingMutation_team$data} from '~/__generated__/NavigateMeetingMutation_team.graphql'
import type {ReflectionGroup_reflectionGroup$data} from '~/__generated__/ReflectionGroup_reflectionGroup.graphql'
import type {NavigateMeetingMutation as TNavigateMeetingMutation} from '../__generated__/NavigateMeetingMutation.graphql'
import type {SharedUpdater, SimpleMutation} from '../types/relayMutations'
import {REFLECT, VOTE} from '../utils/constants'
import isInterruptingChickenPhase from '../utils/isInterruptingChickenPhase'
import getBaseRecord from '../utils/relay/getBaseRecord'
import safeProxy from '../utils/relay/safeProxy'
import {setLocalStageAndPhase} from '../utils/relay/updateLocalStage'
import {isViewerInTextField, isViewerTyping} from '../utils/viewerTypingUtils'
import handleRemoveReflectionGroups from './handlers/handleRemoveReflectionGroups'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment NavigateMeetingMutation_meeting on NewMeeting {
    id
    facilitatorStageId
    phases {
      phaseType
    }
    localStage {
      id
    }
  }
`
graphql`
  fragment NavigateMeetingMutation_team on NavigateMeetingPayload {
    meeting {
      ...SelectMeetingDropdownItem_meeting
      ...NavigateMeetingMutation_meeting @relay(mask: false)
    }
    oldFacilitatorStage {
      id
      isComplete
    }
    # an answer readied before its turn shows to everyone once the turn starts
    facilitatorStage {
      id
      ... on CheckInStage {
        hasResponse
        ...IcebreakerReactions_stage
        response {
          ...useUpdateCheckInResponseMutation_response @relay(mask: false)
        }
      }
    }
    phaseComplete {
      reflect {
        emptyReflectionGroupIds
        reflectionGroups {
          sortOrder
        }
      }
      group {
        emptyReflectionGroupIds
        meeting {
          phases {
            id
            stages {
              id
              isComplete
              isNavigable
              isNavigableByFacilitator
            }
          }
        }
      }
      vote {
        meeting {
          phases {
            id
            ... on DiscussPhase {
              phaseType
              stages {
                # the stage list is replaced wholesale and the viewer is navigated here
                # immediately, so this payload must carry every field the meeting reads on
                # these stages (e.g. the reflection group's reflections, the stage timer)
                ...RetroDiscussPhase_stage
                ...StageTimerControlStage
                ...StageTimerDisplayStage
                id
                isComplete
                isNavigable
                isNavigableByFacilitator
                meetingId
                phaseType
                discussionId
                reflectionGroup {
                  id
                  voteCount
                }
                sortOrder
              }
            }
          }
        }
      }
    }
    unlockedStages {
      id
      isNavigable
      isNavigableByFacilitator
    }
  }
`

const mutation = graphql`
  mutation NavigateMeetingMutation(
    $meetingId: ID!
    $completedStageId: ID
    $facilitatorStageId: ID
  ) {
    navigateMeeting(
      meetingId: $meetingId
      completedStageId: $completedStageId
      facilitatorStageId: $facilitatorStageId
    ) {
      ...NavigateMeetingMutation_team @relay(mask: false)
    }
  }
`

export const navigateMeetingTeamUpdater: SharedUpdater<NavigateMeetingMutation_team$data> = (
  payload,
  {store}
) => {
  const meetingId = safeProxy(payload).getLinkedRecord('meeting').getValue('id')!
  const meeting = store.get<NavigateMeetingMutation_meeting$data>(meetingId)
  if (!meeting) return

  const viewerStageId = safeProxy(meeting).getLinkedRecord('localStage').getValue('id')
  const facilitatorStageId = safeProxy(meeting).getValue('facilitatorStageId')
  const oldMeeting = getBaseRecord(store, meetingId)
  if (!oldMeeting) return
  // everyone moves through a Team Health check on their own, on its page and in a retro that shows it
  const isSelfPaced = meeting.getType() === 'TeamHealthMeeting'
  if (!isSelfPaced && viewerStageId === oldMeeting.facilitatorStageId) {
    const viewerPhaseType = meeting
      .getLinkedRecord('localPhase')!
      .getValue('phaseType') as NewMeetingPhaseTypeEnum
    // a teammate answering the retro's Team Health check stays put while in a text box, even before
    // they type in it
    const isInterruptingViewer =
      viewerPhaseType === 'TEAM_HEALTH'
        ? isViewerTyping() || isViewerInTextField()
        : isInterruptingChickenPhase(viewerPhaseType) && isViewerTyping()
    if (
      !isInterruptingViewer &&
      // if i have spotlight open, i don't want the facilitator to move me around
      !meeting.getValue('spotlightReflectionId')
    ) {
      setLocalStageAndPhase(store, meetingId, facilitatorStageId)
    }
  }

  const emptyReflectionGroupIds = safeProxy(payload)
    .getLinkedRecord('phaseComplete')
    .getLinkedRecord('reflect')
    .getValue('emptyReflectionGroupIds')!
  handleRemoveReflectionGroups(emptyReflectionGroupIds, meetingId, store)

  const emptyGroupReflectionGroupIds = safeProxy(payload)
    .getLinkedRecord('phaseComplete')
    .getLinkedRecord('group')
    .getValue('emptyReflectionGroupIds')!
  handleRemoveReflectionGroups(emptyGroupReflectionGroupIds, meetingId, store)

  if (emptyReflectionGroupIds) {
    const phases = meeting.getLinkedRecords('phases')
    if (!phases) return
    const reflectPhase = phases.find(
      (phase) => phase && phase.getValue('__typename') === 'ReflectPhase'
    )
    if (!reflectPhase) return
    const prompts =
      reflectPhase.getLinkedRecords<ReflectionGroup_reflectionGroup$data[]>('reflectPrompts')
    if (!prompts) return
    prompts.forEach((reflectPrompt) => {
      reflectPrompt?.setValue([], 'editorIds')
    })
  }
  const reflectionGroups =
    meeting.getLinkedRecords<ReflectionGroup_reflectionGroup$data[]>('reflectionGroups')
  if (!reflectionGroups) return
  const sortedReflectionGroups = reflectionGroups
    .slice()
    .sort((a, b) => (a.getValue('sortOrder') < b.getValue('sortOrder') ? -1 : 1))
  meeting.setLinkedRecords(sortedReflectionGroups, 'reflectionGroups')
}

const NavigateMeetingMutation: SimpleMutation<TNavigateMeetingMutation> = (
  atmosphere,
  variables
) => {
  return commitMutation<TNavigateMeetingMutation>(atmosphere, {
    mutation,
    variables,
    onError: snackOnError(atmosphere),
    updater: (store) => {
      const payload = store.getRootField('navigateMeeting')
      navigateMeetingTeamUpdater(payload, {atmosphere, store})
    },
    optimisticUpdater: (store) => {
      const {meetingId, facilitatorStageId, completedStageId} = variables
      const meeting = store.get(meetingId)
      if (!meeting) return
      meeting.setValue(facilitatorStageId, 'facilitatorStageId')
      const phases = meeting.getLinkedRecords('phases')
      if (!phases) return
      for (let ii = 0; ii < phases.length; ii++) {
        const phase = phases[ii]
        if (!phase) continue
        const stages = phase.getLinkedRecords('stages')
        if (!stages) continue
        const stage = stages.find(
          (curStage) => !!curStage && curStage.getValue('id') === completedStageId
        )
        if (stage) {
          stage.setValue(true, 'isComplete')
          const phaseType = stage.getValue('phaseType')
          if (phaseType === VOTE || phaseType === REFLECT) {
            // optimistically creating an array of temporary stages is difficult because they can become undefined
            // same goes for sorting all the reflections based on entities
            // easier to just wait for the return value before advancing
            meeting.setValue(completedStageId, 'facilitatorStageId')
            if (completedStageId) {
              setLocalStageAndPhase(store, meetingId, completedStageId)
            }
          }
        }
      }
    }
  })
}

export default NavigateMeetingMutation
