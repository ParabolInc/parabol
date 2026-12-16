import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingCalendarSeriesActions_teams$key} from '../../__generated__/MeetingCalendarSeriesActions_teams.graphql'
import {CancelSeriesConfirmationModal} from '../../components/CancelSeriesConfirmationModal'
import StartMeetingSeriesNowDialog from '../../components/StartMeetingSeriesNowDialog'
import useAtmosphere from '../../hooks/useAtmosphere'
import useUpdateMeetingSeriesMutation from '../../mutations/useUpdateMeetingSeriesMutation'
import lazyPreload from '../../utils/lazyPreload'
import useStartSeriesNow from './useStartSeriesNow'

export type SeriesAction =
  | {kind: 'invite'; teamId: string}
  | {kind: 'cancel'; seriesId: string}
  | {kind: 'startNow'; seriesId: string}

const AddTeamMemberModal = lazyPreload(
  () => import(/* webpackChunkName: 'AddTeamMemberModal' */ '../../components/AddTeamMemberModal')
)

interface Props {
  teamsRef: MeetingCalendarSeriesActions_teams$key
  action: SeriesAction | null
  onClose: () => void
}

// The dialogs a series' popover opens. They live here because opening a dialog moves focus out of
// the popover, which closes it along with anything inside it
const MeetingCalendarSeriesActions = ({teamsRef, action, onClose}: Props) => {
  const teams = useFragment(
    graphql`
      fragment MeetingCalendarSeriesActions_teams on Team @relay(plural: true) {
        id
        teamMembers {
          ...AddTeamMemberModal_teamMembers
        }
        activeMeetingSeries {
          id
          title
          groupSeries {
            id
          }
        }
      }
    `,
    teamsRef
  )
  const atmosphere = useAtmosphere()
  const [updateSeries, isCancelling] = useUpdateMeetingSeriesMutation()
  const [startSeriesNow, isStarting] = useStartSeriesNow()
  const series =
    action && action.kind !== 'invite'
      ? teams
          .flatMap(({activeMeetingSeries}) => activeMeetingSeries)
          .find(({id}) => id === action.seriesId)
      : undefined
  const invitingTeam =
    action?.kind === 'invite' ? teams.find(({id}) => id === action.teamId) : undefined
  const cancelSeries = () => {
    if (!series || isCancelling) return
    updateSeries({
      variables: {meetingSeriesId: series.id, rrule: null},
      onCompleted: () => {
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'meetingSeriesCancelled',
          message: 'Recurrence cancelled.',
          autoDismiss: 8,
          showDismissButton: true
        })
        onClose()
      }
    })
  }
  return (
    <>
      {invitingTeam && (
        <Suspense fallback={null}>
          <AddTeamMemberModal
            isOpen={true}
            onClose={onClose}
            teamId={invitingTeam.id}
            teamMembers={invitingTeam.teamMembers}
          />
        </Suspense>
      )}
      <CancelSeriesConfirmationModal
        isOpen={action?.kind === 'cancel' && !!series}
        onClose={onClose}
        seriesTitle={series?.title ?? ''}
        onConfirm={cancelSeries}
      />
      <StartMeetingSeriesNowDialog
        isOpen={action?.kind === 'startNow' && !!series}
        onClose={onClose}
        onConfirm={() => series && startSeriesNow(series.id, onClose)}
        isSubmitting={isStarting}
        teamCount={(series?.groupSeries.length ?? 0) + 1}
      />
    </>
  )
}

export default MeetingCalendarSeriesActions
