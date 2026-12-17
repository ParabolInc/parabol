import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivitySettings_teams$key} from '../../__generated__/NewActivitySettings_teams.graphql'
import NewMeetingActionsCurrentMeetings from '../../components/NewMeetingActionsCurrentMeetings'
import NewMeetingSettingsToggleAnonymity from '../../components/NewMeetingSettingsToggleAnonymity'
import NewMeetingSettingsToggleCheckIn from '../../components/NewMeetingSettingsToggleCheckIn'
import NewMeetingSettingsToggleReviewPastTasks from '../../components/NewMeetingSettingsToggleReviewPastTasks'
import NewMeetingSettingsToggleTeamHealth from '../../components/NewMeetingSettingsToggleTeamHealth'
import StyledError from '../../components/StyledError'
import TeamPicker from '../../components/TeamPicker/TeamPicker'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import UpdateTemplateScopeMutation from '../../mutations/UpdateTemplateScopeMutation'

interface Props {
  type: MeetingTypeEnum
  // only the teams the picked template is shared with
  teamsRef: NewActivitySettings_teams$key
  runningTeamId: string
  onChooseTeam: (teamId: string) => void
  healthTeamIds: string[]
  onToggleHealthTeam: (teamId: string) => void
  templateId: string | undefined
  templateScope: string | undefined
}

const NewActivitySettings = (props: Props) => {
  const {type, teamsRef, runningTeamId, onChooseTeam, healthTeamIds, onToggleHealthTeam} = props
  const {templateId, templateScope} = props
  const teams = useFragment(
    graphql`
      fragment NewActivitySettings_teams on Team @relay(plural: true) {
        id
        retroSettings: meetingSettings(meetingType: retrospective) {
          ...NewMeetingSettingsToggleCheckIn_settings
          ...NewMeetingSettingsToggleTeamHealth_settings
          ...NewMeetingSettingsToggleReviewPastTasks_settings
          ...NewMeetingSettingsToggleAnonymity_settings
        }
        pokerSettings: meetingSettings(meetingType: poker) {
          ...NewMeetingSettingsToggleCheckIn_settings
        }
        actionSettings: meetingSettings(meetingType: action) {
          ...NewMeetingSettingsToggleCheckIn_settings
        }
        ...TeamPicker_teams
        ...NewMeetingActionsCurrentMeetings_team
      }
    `,
    teamsRef
  )
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, error} = useMutationProps({errorDisplay: 'inline'})
  const runningTeam = teams.find(({id}) => id === runningTeamId)
  if (!runningTeam) return null
  const onShareToOrg =
    templateScope === 'TEAM' && templateId
      ? () =>
          UpdateTemplateScopeMutation(
            atmosphere,
            {scope: 'ORGANIZATION', templateId},
            {onError, onCompleted}
          )
      : undefined
  return (
    <div className='flex flex-col gap-2'>
      {type === 'teamHealth' ? (
        <TeamPicker
          isMultiple
          restrictToOneOrg
          variant='field'
          teamsRef={teams}
          selectedTeamIds={healthTeamIds}
          onToggleTeam={onToggleHealthTeam}
        />
      ) : (
        <TeamPicker
          teamsRef={teams}
          selectedTeamId={runningTeam.id}
          onSelectTeam={onChooseTeam}
          onShareToOrg={onShareToOrg}
          variant='field'
        />
      )}
      {type === 'retrospective' && (
        <>
          <NewMeetingSettingsToggleCheckIn
            settingsRef={runningTeam.retroSettings}
            variant='switch'
          />
          <NewMeetingSettingsToggleTeamHealth
            settingsRef={runningTeam.retroSettings}
            variant='switch'
          />
          <NewMeetingSettingsToggleReviewPastTasks
            settingsRef={runningTeam.retroSettings}
            variant='switch'
          />
          <NewMeetingSettingsToggleAnonymity
            settingsRef={runningTeam.retroSettings}
            variant='switch'
          />
        </>
      )}
      {type === 'poker' && (
        <NewMeetingSettingsToggleCheckIn settingsRef={runningTeam.pokerSettings} variant='switch' />
      )}
      {type === 'action' && (
        <NewMeetingSettingsToggleCheckIn
          settingsRef={runningTeam.actionSettings}
          variant='switch'
        />
      )}
      {type !== 'teamHealth' && <NewMeetingActionsCurrentMeetings team={runningTeam} />}
      {error && <StyledError>{error.message}</StyledError>}
    </div>
  )
}

export default NewActivitySettings
