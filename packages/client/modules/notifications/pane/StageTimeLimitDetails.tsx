import {cn} from '../../../ui/cn'
import Info from '../../../ui/icons/Info'
import plural from '../../../utils/plural'
import type {StageTimeLimitSummary} from './getStageTimeLimitSummary'
import NotificationPaneNote from './NotificationPaneNote'

interface Props {
  summary: StageTimeLimitSummary
  isViewerFacilitator: boolean
}

const statTileClassName = 'rounded-lg bg-surface-app px-3 py-2.5'

const StageTimeLimitDetails = ({summary, isViewerFacilitator}: Props) => {
  const {endedStageLine, reflectionCount, readyCount, nextPhaseLabel} = summary
  const hasStats = reflectionCount !== null || readyCount !== null
  return (
    <>
      <p className='m-0 text-fg-secondary text-sm leading-[22px]'>
        <b className='font-semibold text-fg-primary'>Time’s up.</b>
        {endedStageLine && ` ${endedStageLine}.`}
      </p>
      {hasStats && (
        <div className='grid auto-cols-fr grid-flow-col gap-2'>
          {reflectionCount !== null && (
            <div className={statTileClassName}>
              <div className='font-semibold text-fg-primary text-xl leading-6'>
                {reflectionCount}
              </div>
              <div className='text-fg-secondary text-xs'>
                {plural(reflectionCount, 'reflection')}
              </div>
            </div>
          )}
          {readyCount && (
            <div className={statTileClassName}>
              <div className='font-semibold text-fg-primary text-xl leading-6'>
                {readyCount.readyTeammateCount} of {readyCount.teammateCount}
              </div>
              <div className='text-fg-secondary text-xs'>
                {plural(readyCount.teammateCount, 'teammate')} marked ready
              </div>
              <div className='mt-1.5 flex gap-0.75' aria-hidden='true'>
                {Array.from({length: readyCount.teammateCount}, (_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'h-1 flex-1 rounded-full',
                      index < readyCount.readyTeammateCount ? 'bg-jade-500' : 'bg-surface-well'
                    )}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {isViewerFacilitator && nextPhaseLabel && (
        <NotificationPaneNote icon={Info}>
          Nothing moves on by itself. Move to {nextPhaseLabel} when you’re ready.
        </NotificationPaneNote>
      )}
    </>
  )
}

export default StageTimeLimitDetails
