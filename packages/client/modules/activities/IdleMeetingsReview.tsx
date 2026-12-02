import {useLocation} from '@tanstack/react-router'
import {useMemo, useRef} from 'react'
import type {IdleMeetings_viewer$data} from '../../__generated__/IdleMeetings_viewer.graphql'
import getIdleBarCopy from './getIdleBarCopy'
import getIdleConfirmCopy, {getIdleEndingLabel} from './getIdleConfirmCopy'
import IdleMeetingsBar from './IdleMeetingsBar'
import IdleMeetingsHeader from './IdleMeetingsHeader'
import IdleMeetingsTable from './IdleMeetingsTable'
import useEndIdleMeetings from './useEndIdleMeetings'
import useHeadingFocusRescue from './useHeadingFocusRescue'
import useHoldFocusThroughDoubleClick from './useHoldFocusThroughDoubleClick'
import useIdleMeetings from './useIdleMeetings'
import useIdlePicks from './useIdlePicks'

interface Props {
  teams: IdleMeetings_viewer$data['teams']
}

const IdleMeetingsReview = (props: Props) => {
  const {teams} = props
  const retryMeetingIds = useLocation({select: (location) => location.state.idleRetryMeetingIds})
  const {
    idleMeetings,
    orderedIdleMeetings,
    idleMeetingIds,
    defaultPicks,
    groups,
    needsLookMeetingTypes
  } = useIdleMeetings(teams)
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
  const isBarShown = idleMeetings.length > 0 || step !== 'reviewing'
  const headingRef = useHeadingFocusRescue(isBarShown)
  const reviewRootRef = useRef<HTMLDivElement>(null)
  useHoldFocusThroughDoubleClick(reviewRootRef, step !== 'reviewing')

  return (
    <div ref={reviewRootRef} className='contents'>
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

export default IdleMeetingsReview
