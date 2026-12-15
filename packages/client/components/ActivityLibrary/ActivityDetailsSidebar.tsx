import graphql from 'babel-plugin-relay/macro'
import {useEffect, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {ActivityDetailsSidebar_teams$key} from '~/__generated__/ActivityDetailsSidebar_teams.graphql'
import type {ActivityDetailsSidebar_template$key} from '~/__generated__/ActivityDetailsSidebar_template.graphql'
import UpdateTemplateScopeMutation from '~/mutations/UpdateTemplateScopeMutation'
import {
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon
} from '~/ui/icons'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Spinner} from '../../ui/Spinner/Spinner'
import sortByTier from '../../utils/sortByTier'
import NewMeetingActionsCurrentMeetings from '../NewMeetingActionsCurrentMeetings'
import NewMeetingSettingsToggleAnonymity from '../NewMeetingSettingsToggleAnonymity'
import NewMeetingSettingsToggleCheckIn from '../NewMeetingSettingsToggleCheckIn'
import NewMeetingSettingsToggleReviewPastTasks from '../NewMeetingSettingsToggleReviewPastTasks'
import NewMeetingSettingsToggleTeamHealth from '../NewMeetingSettingsToggleTeamHealth'
import StartMeetingUpgradeModal from '../StartMeetingUpgradeModal'
import StyledError from '../StyledError'
import StyledLink from '../StyledLink'
import TeamPicker from '../TeamPicker/TeamPicker'
import ScheduleMeetingButton from './ScheduleMeetingButton'
import useStartActivity from './useStartActivity'

interface Props {
  selectedTemplateRef: ActivityDetailsSidebar_template$key
  teamsRef: ActivityDetailsSidebar_teams$key
  type: MeetingTypeEnum
  preferredTeamId: string | null | undefined
}

const ActivityDetailsSidebar = (props: Props) => {
  const {selectedTemplateRef, teamsRef, type, preferredTeamId} = props
  const [isMinimized, setIsMinimized] = useState(false)

  const selectedTemplate = useFragment(
    graphql`
      fragment ActivityDetailsSidebar_template on MeetingTemplate {
        id
        type
        teamId
        orgId
        scope
      }
    `,
    selectedTemplateRef
  )

  const teams = useFragment(
    graphql`
      fragment ActivityDetailsSidebar_teams on Team @relay(plural: true) {
        id
        lastMeetingType
        name
        tier
        orgId
        retroSettings: meetingSettings(meetingType: retrospective) {
          ... on RetrospectiveMeetingSettings {
            selectedTemplateId
          }
          ...NewMeetingSettingsToggleCheckIn_settings
          ...NewMeetingSettingsToggleTeamHealth_settings
          ...NewMeetingSettingsToggleReviewPastTasks_settings
          ...NewMeetingSettingsToggleAnonymity_settings
        }
        pokerSettings: meetingSettings(meetingType: poker) {
          ... on PokerMeetingSettings {
            selectedTemplateId
          }
          ...NewMeetingSettingsToggleCheckIn_settings
        }
        teamPromptSettings: meetingSettings(meetingType: teamPrompt) {
          ... on TeamPromptMeetingSettings {
            selectedTemplateId
          }
        }
        actionSettings: meetingSettings(meetingType: action) {
          ...NewMeetingSettingsToggleCheckIn_settings
        }
        ...TeamPicker_teams
        ...NewMeetingActionsCurrentMeetings_team
        ...ScheduleMeetingButton_team
        ...ScheduleDialog_team
      }
    `,
    teamsRef
  )

  const atmosphere = useAtmosphere()
  const templateTeam = teams.find((team) => team.id === selectedTemplate.teamId)

  const availableTeams =
    selectedTemplate.scope === 'PUBLIC'
      ? teams
      : selectedTemplate.scope === 'ORGANIZATION'
        ? teams.filter((team) => team.orgId === selectedTemplate.orgId)
        : // it is a team-scoped template, templateTeam  must exist
          [templateTeam!]

  const availableTeamsRef = useRef(availableTeams)

  useEffect(() => {
    availableTeamsRef.current = availableTeams
  }, [availableTeams])

  const [selectedTeam, setSelectedTeam] = useState(
    () =>
      availableTeams.find((team) => team.id === preferredTeamId) ??
      templateTeam ??
      sortByTier(availableTeams)[0]
  )

  const onSelectTeam = (teamId: string) => {
    const currentAvailableTeams = availableTeamsRef.current
    const newTeam = currentAvailableTeams.find((team) => team.id === teamId)
    newTeam && setSelectedTeam(newTeam)
  }
  // selectedTeam is the team as it was when picked, so its settings come from the latest data
  const teamSettings =
    selectedTeam && (teams.find(({id}) => id === selectedTeam.id) ?? selectedTeam)
  const teamTemplateIds: Partial<Record<MeetingTypeEnum, string | null | undefined>> = {
    retrospective: teamSettings?.retroSettings.selectedTemplateId,
    poker: teamSettings?.pokerSettings.selectedTemplateId,
    teamPrompt: teamSettings?.teamPromptSettings.selectedTemplateId
  }
  const {
    mutationProps,
    isStarting,
    handleStartActivity,
    handleStartAnyway,
    upgradeModalState,
    closeUpgradeModal
  } = useStartActivity(type, selectedTemplate.id, selectedTeam?.id, teamTemplateIds[type])
  const {onError, onCompleted, error} = mutationProps

  // user has no teams
  if (!selectedTeam)
    return (
      <div className='flex w-full flex-col items-center border-hairline border-t border-solid bg-surface-card px-4 pt-2 lg:top-0 lg:right-0 lg:h-full lg:w-96 lg:flex-1 lg:border-l lg:pt-14'>
        <div className='self-center italic'>You have no teams to start a meeting with!</div>
        <StyledLink to='/newteam'>Create a team</StyledLink>
      </div>
    )

  const handleShareToOrg =
    templateTeam && selectedTemplate.scope === 'TEAM'
      ? () => {
          selectedTemplate &&
            UpdateTemplateScopeMutation(
              atmosphere,
              {scope: 'ORGANIZATION', templateId: selectedTemplate.id},
              {onError, onCompleted}
            )
        }
      : undefined

  const meetingNamePlaceholder =
    type === 'retrospective'
      ? 'Retro'
      : type === 'teamPrompt'
        ? 'Standup'
        : type === 'poker'
          ? 'Poker'
          : type === 'action'
            ? 'Check-in'
            : 'Meeting'
  const withRecurrence = type === 'teamPrompt' || type === 'retrospective'

  return (
    <>
      <div className='sticky bottom-0 flex w-full flex-col border-hairline border-t border-solid bg-surface-card px-4 pt-2 lg:top-0 lg:right-0 lg:h-full lg:w-96 lg:flex-1 lg:border-l lg:pt-14'>
        <div className='grow'>
          <div className='flex items-center justify-between pt-2 font-semibold text-xl lg:pt-0'>
            Settings
            <span
              className='hover:cursor-pointer lg:hidden'
              onClick={() => setIsMinimized(!isMinimized)}
            >
              {isMinimized ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
            </span>
          </div>

          <div
            className={cn(
              'transition-max-height duration-300 ease-in-out',
              isMinimized
                ? 'max-h-0 opacity-0 lg:max-h-[100vh] lg:opacity-100'
                : 'max-h-[100vh] pb-4 lg:pb-0'
            )}
          >
            <div className='mt-6 flex grow flex-col gap-2'>
              <TeamPicker
                onSelectTeam={onSelectTeam}
                selectedTeamId={selectedTeam.id}
                teamsRef={availableTeams}
                onShareToOrg={handleShareToOrg}
              />
              {type === 'retrospective' && (
                <>
                  <NewMeetingSettingsToggleCheckIn settingsRef={selectedTeam.retroSettings} />
                  <NewMeetingSettingsToggleTeamHealth settingsRef={selectedTeam.retroSettings} />
                  <NewMeetingSettingsToggleReviewPastTasks
                    settingsRef={selectedTeam.retroSettings}
                  />
                  <NewMeetingSettingsToggleAnonymity settingsRef={selectedTeam.retroSettings} />
                </>
              )}
              {type === 'poker' && (
                <NewMeetingSettingsToggleCheckIn settingsRef={selectedTeam.pokerSettings} />
              )}
              {type === 'action' && (
                <NewMeetingSettingsToggleCheckIn settingsRef={selectedTeam.actionSettings} />
              )}
            </div>
          </div>
        </div>

        <div className='z-10 flex h-fit w-full flex-col gap-2 pb-4'>
          {error && <StyledError>{error.message}</StyledError>}
          <NewMeetingActionsCurrentMeetings team={selectedTeam} />
          <ScheduleMeetingButton
            handleStartActivity={handleStartActivity}
            mutationProps={{...mutationProps, submitting: mutationProps.submitting || isStarting}}
            teamRef={selectedTeam}
            placeholder={meetingNamePlaceholder}
            withRecurrence={withRecurrence}
          />
          <Button
            variant='primary'
            size='sm'
            onClick={() => handleStartActivity()}
            disabled={isStarting}
            className='h-14 gap-2 disabled:opacity-100'
          >
            {isStarting && <Spinner className='h-5 w-5 text-white' />}
            <div className='text-lg'>{isStarting ? 'Starting…' : 'Start Activity'}</div>
          </Button>
        </div>
      </div>
      {upgradeModalState && (
        <StartMeetingUpgradeModal
          isOpen={true}
          isHardBlock={upgradeModalState.isHardBlock}
          teamCount={upgradeModalState.teamCount}
          meetingCount={upgradeModalState.meetingCount}
          orgId={selectedTeam.orgId}
          onClose={closeUpgradeModal}
          onStartAnyway={upgradeModalState.isHardBlock ? undefined : handleStartAnyway}
        />
      )}
    </>
  )
}

export default ActivityDetailsSidebar
