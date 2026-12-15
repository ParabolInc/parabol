import {useRef, useState} from 'react'
import type {RRule} from 'rrule'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {CreateGcalEventInput} from '../../__generated__/StartRetrospectiveMutation.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import useNavigateInTransition from '../../hooks/useNavigateInTransition'
import SelectTemplateMutation from '../../mutations/SelectTemplateMutation'
import StartCheckInMutation from '../../mutations/StartCheckInMutation'
import StartRetrospectiveMutation from '../../mutations/StartRetrospectiveMutation'
import StartSprintPokerMutation from '../../mutations/StartSprintPokerMutation'
import StartTeamPromptMutation from '../../mutations/StartTeamPromptMutation'
import type {CompletedHandler} from '../../types/relayMutations'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'

export type UpgradeModalState = {
  isHardBlock: boolean
  teamCount: number
  meetingCount: number
}

type PendingStartArgs = {
  name?: string
  rrule?: RRule
  gcalInput?: CreateGcalEventInput
}

// Starts a retro, poker, standup or check-in for one team, selecting the template for that team first
const useStartActivity = (
  type: MeetingTypeEnum,
  templateId: string,
  teamId: string | undefined,
  teamTemplateId: string | null | undefined
) => {
  const atmosphere = useAtmosphere()
  const [upgradeModalState, setUpgradeModalState] = useState<UpgradeModalState | null>(null)
  const pendingStartArgs = useRef<PendingStartArgs>({})
  const mutationProps = useMutationProps({errorDisplay: 'inline'})
  const {onError, onCompleted} = mutationProps
  // not mutationProps.submitting, since connecting Google Calendar in the schedule dialog submits too
  const [isSubmittingStart, setIsSubmittingStart] = useState(false)
  const [navigateToMeeting, isOpeningMeeting] = useNavigateInTransition()
  const isStarting = isSubmittingStart || isOpeningMeeting

  const tryShowUpgradeModal = (extensions: Record<string, unknown> | null | undefined) => {
    const code = extensions?.code
    if (code !== 'MAX_TEAM_UPGRADE_REQUIRED' && code !== 'MAX_TEAM_UPGRADE_SUGGESTED') return false
    setUpgradeModalState({
      isHardBlock: code === 'MAX_TEAM_UPGRADE_REQUIRED',
      teamCount: (extensions?.teamCount as number) ?? 0,
      meetingCount: (extensions?.meetingCount as number) ?? 0
    })
    return true
  }

  const makeUpgradeAwareOnCompleted =
    (innerOnCompleted: CompletedHandler): CompletedHandler =>
    (res, errors) => {
      innerOnCompleted(res, errors)
      errors?.find((e) => tryShowUpgradeModal(e.extensions))
    }

  const makeUpgradeAwareOnError =
    (innerOnError: typeof onError): typeof onError =>
    (error) => {
      const serverErrors = error instanceof GraphQLServerError ? error.errors : []
      if (serverErrors.some((e) => tryShowUpgradeModal(e.extensions))) return
      innerOnError(error)
    }

  const startActivity = (
    name?: string,
    rrule?: RRule,
    gcalInput?: CreateGcalEventInput,
    ignoreSuggestedUpgrade?: boolean
  ) => {
    if (isStarting || !teamId) return
    setIsSubmittingStart(true)
    const onStartError: typeof onError = (startError) => {
      setIsSubmittingStart(false)
      onError(startError)
    }
    const handlers = {
      navigate: navigateToMeeting,
      onError: makeUpgradeAwareOnError(onStartError),
      onCompleted: makeUpgradeAwareOnCompleted((res, errors) => {
        setIsSubmittingStart(false)
        onCompleted(res, errors)
      })
    }
    const startWithSelectedTemplate = () => {
      if (type === 'retrospective') {
        StartRetrospectiveMutation(
          atmosphere,
          {teamId, name, rrule: rrule?.toString(), gcalInput, ignoreSuggestedUpgrade},
          handlers
        )
      } else if (type === 'poker') {
        StartSprintPokerMutation(atmosphere, {teamId, gcalInput, ignoreSuggestedUpgrade}, handlers)
      } else if (type === 'teamPrompt') {
        StartTeamPromptMutation(
          atmosphere,
          {teamId, name, rrule: rrule?.toString(), gcalInput, ignoreSuggestedUpgrade},
          handlers
        )
      }
    }
    if (type === 'action') {
      StartCheckInMutation(atmosphere, {teamId, gcalInput, ignoreSuggestedUpgrade}, handlers)
    } else if (teamTemplateId === templateId) {
      startWithSelectedTemplate()
    } else {
      // a meeting starts with the template its team has selected
      SelectTemplateMutation(
        atmosphere,
        {selectedTemplateId: templateId, teamId},
        {onCompleted: startWithSelectedTemplate, onError: onStartError}
      )
    }
  }

  const handleStartActivity = (name?: string, rrule?: RRule, gcalInput?: CreateGcalEventInput) => {
    pendingStartArgs.current = {name, rrule, gcalInput}
    startActivity(name, rrule, gcalInput)
  }

  const handleStartAnyway = () => {
    setUpgradeModalState(null)
    const {name, rrule, gcalInput} = pendingStartArgs.current
    startActivity(name, rrule, gcalInput, true)
  }

  const closeUpgradeModal = () => setUpgradeModalState(null)

  return {
    mutationProps,
    isStarting,
    handleStartActivity,
    handleStartAnyway,
    upgradeModalState,
    closeUpgradeModal
  }
}

export default useStartActivity
