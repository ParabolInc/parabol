import {useNavigate} from '@tanstack/react-router'
import type {RRule} from 'rrule'
import type {
  CreateGcalEventInput,
  useStartTeamHealthMutation$data
} from '../../__generated__/useStartTeamHealthMutation.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useStartMeetingSeriesNowMutation from '../../mutations/useStartMeetingSeriesNowMutation'
import useStartTeamHealthMutation from '../../mutations/useStartTeamHealthMutation'
import type {SnackAction} from '../Snackbar'

type StartTeamHealthResult = useStartTeamHealthMutation$data['startTeamHealth']

// Starts or schedules Team Health for each of the teams, then reports it from the dashboard
const useStartTeamHealth = (templateId: string, teamIds: string[], onStarted?: () => void) => {
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const [execute, submitting] = useStartTeamHealthMutation()
  const [startMeetingSeriesNow] = useStartMeetingSeriesNowMutation()

  const getSnackAction = ({
    meetings,
    teams: startedTeams
  }: StartTeamHealthResult): SnackAction | undefined => {
    const startedTeam = startedTeams.length === 1 ? startedTeams[0] : undefined
    if (!startedTeam) return undefined
    if (meetings.length > 0) {
      // an org leader can start a meeting for a team they are not on, & they cannot join that one
      const joinableMeeting = meetings.find(({team}) => team.isViewerOnTeam)
      if (!joinableMeeting) return undefined
      return {
        label: 'Join now',
        callback: () => navigate({to: '/meet/$meetingId', params: {meetingId: joinableMeeting.id}})
      }
    }
    // no meeting yet: the series we just scheduled is the newest one awaiting its first meeting
    const [scheduledSeries] = startedTeam.activeMeetingSeries
      .filter((series) => !series.cancelledAt && !series.mostRecentMeeting)
      .sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1))
    if (!scheduledSeries) return undefined
    return {
      label: 'Start now',
      callback: () => {
        startMeetingSeriesNow({
          variables: {meetingSeriesId: scheduledSeries.id},
          onCompleted: (res) => {
            const {meeting} = res.startMeetingSeriesNow
            if (meeting) {
              navigate({to: '/meet/$meetingId', params: {meetingId: meeting.id}})
              return
            }
            atmosphere.eventEmitter.emit('addSnackbar', {
              key: 'startMeetingSeriesNow',
              autoDismiss: 5,
              showDismissButton: true,
              message: 'Started the next meeting for each team'
            })
          }
        })
      }
    }
  }

  const startTeamHealth = (name?: string, rrule?: RRule, gcalInput?: CreateGcalEventInput) => {
    if (submitting || teamIds.length === 0) return
    execute({
      variables: {
        teamIds,
        templateId,
        name,
        rrule: rrule?.toString(),
        gcalInput
      },
      onCompleted: (res) => {
        onStarted?.()
        navigate({to: '/meetings'})
        const {meetings, teams: startedTeams} = res.startTeamHealth
        const teamCount = startedTeams.length
        const verb = meetings.length > 0 ? 'Started' : 'Scheduled'
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'startTeamHealth',
          autoDismiss: 10,
          showDismissButton: true,
          message: `${verb} Team Health for ${teamCount} team${teamCount === 1 ? '' : 's'}`,
          action: getSnackAction(res.startTeamHealth)
        })
      }
    })
  }

  return [startTeamHealth, submitting] as const
}

export default useStartTeamHealth
