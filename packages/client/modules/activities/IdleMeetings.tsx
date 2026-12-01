import {useLocation} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useEffect, useMemo, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {
  IdleMeetings_viewer$data,
  IdleMeetings_viewer$key
} from '../../__generated__/IdleMeetings_viewer.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import getIdleBarCopy from './getIdleBarCopy'
import getIdleConfirmCopy, {getIdleEndingLabel} from './getIdleConfirmCopy'
import IdleMeetingsBar from './IdleMeetingsBar'
import IdleMeetingsHeader from './IdleMeetingsHeader'
import IdleMeetingsTable from './IdleMeetingsTable'
import useEndIdleMeetings from './useEndIdleMeetings'
import useIdleMeetings from './useIdleMeetings'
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
  const retryMeetingIds = useLocation({select: (location) => location.state.idleRetryMeetingIds})
  const {
    idleMeetings,
    orderedIdleMeetings,
    idleMeetingIds,
    defaultPicks,
    groups,
    needsLookMeetingTypes
  } = useIdleMeetings(viewer.teams)
  const {pickedIds, isDefault, isRetryPicks, setPicked, resetPicks} = useIdlePicks(
    idleMeetingIds,
    defaultPicks.pickedIds,
    retryMeetingIds
  )
  const pickedMeetings = useMemo(
    () => orderedIdleMeetings.filter(({id}) => pickedIds.has(id)),
    [orderedIdleMeetings, pickedIds]
  )
  const {step, endingRun, isRereading, lockedPickIds, ask, cancel, confirm} =
    useEndIdleMeetings(pickedMeetings)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const isBarShown = idleMeetings.length > 0 || step !== 'reviewing'
  const wasBarShownRef = useRef(isBarShown)
  useEffect(() => {
    if (wasBarShownRef.current && !isBarShown && document.activeElement === document.body) {
      headingRef.current?.focus()
    }
    wasBarShownRef.current = isBarShown
  }, [isBarShown])
  useDocumentTitle('End idle meetings | Parabol', 'Activities')

  return (
    <div className='mx-auto flex w-full max-w-280 flex-col fuzzy-tablet:px-5 px-2 fuzzy-tablet:pb-16 pb-12'>
      <IdleMeetingsHeader idleMeetingCount={idleMeetings.length} headingRef={headingRef} />
      {isBarShown && (
        <>
          <IdleMeetingsBar
            step={step}
            copy={getIdleBarCopy({
              pickedCount: pickedIds.size,
              totalCount: idleMeetings.length,
              defaultPickCount: defaultPicks.pickedIds.size,
              isDefault,
              isRetryPicks,
              needsLookMeetingTypes
            })}
            confirmCopy={getIdleConfirmCopy(pickedMeetings)}
            endingLabel={
              endingRun ? getIdleEndingLabel(endingRun.index, endingRun.meetings.length) : ''
            }
            pickedCount={pickedIds.size}
            totalCount={idleMeetings.length}
            isDefault={isDefault}
            isRereading={isRereading}
            onSetAllPicked={(isPicked) => setPicked(idleMeetingIds, isPicked)}
            onReset={resetPicks}
            onAsk={ask}
            onCancel={cancel}
            onConfirm={confirm}
          />
          <IdleMeetingsTable
            groups={groups}
            pickedIds={lockedPickIds}
            isLocked={step !== 'reviewing'}
            onSetPicked={setPicked}
          />
        </>
      )}
    </div>
  )
}

export default IdleMeetings
