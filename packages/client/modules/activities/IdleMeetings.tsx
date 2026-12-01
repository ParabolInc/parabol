import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {
  IdleMeetings_viewer$data,
  IdleMeetings_viewer$key
} from '../../__generated__/IdleMeetings_viewer.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import getDefaultIdlePicks from './getDefaultIdlePicks'
import getIdleBarCopy from './getIdleBarCopy'
import getIdleMeetings from './getIdleMeetings'
import groupIdleMeetingsByAge from './groupIdleMeetingsByAge'
import IdleMeetingsBar from './IdleMeetingsBar'
import IdleMeetingsHeader from './IdleMeetingsHeader'
import IdleMeetingsTable from './IdleMeetingsTable'
import useIdlePicks from './useIdlePicks'

export type IdleMeeting = IdleMeetings_viewer$data['teams'][number]['activeMeetings'][number] & {
  idleDays: number
}

interface Props {
  viewerRef: IdleMeetings_viewer$key
}

const IdleMeetings = (props: Props) => {
  const {viewerRef} = props
  const viewer = useFragment(
    graphql`
      fragment IdleMeetings_viewer on User {
        teams {
          activeMeetings {
            id
            name
            meetingType
            updatedAt
            scheduledEndTime
            facilitatorStageId
            team {
              id
              name
            }
            phases {
              phaseType
              stages {
                id
                isComplete
              }
            }
            ...IdleMeetingRow_meeting
          }
        }
      }
    `,
    viewerRef
  )
  const idleMeetings = useMemo(() => getIdleMeetings(viewer.teams, Date.now()), [viewer.teams])
  const defaultPicks = useMemo(() => getDefaultIdlePicks(idleMeetings), [idleMeetings])
  const groups = useMemo(() => groupIdleMeetingsByAge(idleMeetings), [idleMeetings])
  const idleMeetingIds = useMemo(() => idleMeetings.map(({id}) => id), [idleMeetings])
  const {pickedIds, isDefault, isRetryPicks, setPicked, resetPicks} = useIdlePicks(
    idleMeetingIds,
    defaultPicks.pickedIds
  )
  const needsLookMeetingTypes = idleMeetings
    .filter(({id}) => defaultPicks.needsLookIds.has(id))
    .map(({meetingType}) => meetingType)
  const copy = getIdleBarCopy({
    pickedCount: pickedIds.size,
    totalCount: idleMeetings.length,
    defaultPickCount: defaultPicks.pickedIds.size,
    isDefault,
    isRetryPicks,
    needsLookMeetingTypes
  })
  useDocumentTitle('End idle meetings | Parabol', 'Activities')

  return (
    <div className='mx-auto flex w-full max-w-280 flex-col fuzzy-tablet:px-5 px-2 fuzzy-tablet:pb-16 pb-12'>
      <IdleMeetingsHeader idleMeetingCount={idleMeetings.length} />
      {idleMeetings.length > 0 && (
        <>
          <IdleMeetingsBar
            copy={copy}
            pickedCount={pickedIds.size}
            totalCount={idleMeetings.length}
            isDefault={isDefault}
            onSetAllPicked={(isPicked) => setPicked(idleMeetingIds, isPicked)}
            onReset={resetPicks}
          />
          <IdleMeetingsTable groups={groups} pickedIds={pickedIds} onSetPicked={setPicked} />
        </>
      )}
    </div>
  )
}

export default IdleMeetings
