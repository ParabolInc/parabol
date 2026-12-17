import type {UploadProgress} from '../fileUpload/uploadProgressStore'
import {formatFileSize} from './formatFileSize'
import {formatTimeLeft} from './formatTimeLeft'

interface Props {
  name: string
  progress: UploadProgress | undefined
}

const getUploadStatus = (progress: UploadProgress | undefined) => {
  if (!progress || progress.phase === 'uploading') return {statusText: 'Uploading…'}
  if (progress.phase === 'starting') return {statusText: 'Starting upload…'}
  if (progress.phase === 'finishing') return {statusText: 'Finishing up…', percent: 100}
  const {loaded, total, secondsLeft} = progress
  const percent = total ? Math.min(99, Math.floor((loaded / total) * 100)) : 0
  return {
    statusText: `${percent}% · ${formatFileSize(loaded)} of ${formatFileSize(total)}`,
    percent,
    timeLeft: secondsLeft === null ? undefined : formatTimeLeft(secondsLeft)
  }
}

export const FileBlockUploadProgress = ({name, progress}: Props) => {
  const {statusText, percent, timeLeft} = getUploadStatus(progress)
  const isDeterminate = percent !== undefined
  const valueText =
    progress?.phase === 'sending'
      ? [`${percent}%`, timeLeft?.toLowerCase()].filter(Boolean).join(', ')
      : statusText
  return (
    <div className='mt-2'>
      <div
        role='progressbar'
        aria-label={`Uploading ${name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={valueText}
        className='h-1 overflow-hidden rounded-full bg-surface-well'
      >
        {isDeterminate ? (
          <div
            style={{width: `${percent}%`}}
            className='h-full rounded-full bg-accent-strong transition-[width] duration-200 motion-reduce:transition-none'
          />
        ) : (
          <div className='h-full w-1/3 animate-navigation-progress rounded-full bg-accent-strong motion-reduce:animate-none' />
        )}
      </div>
      <div className='mt-1 flex justify-between gap-2 text-fg-muted text-xs tabular-nums'>
        <span>{statusText}</span>
        {timeLeft && <span>{timeLeft}</span>}
      </div>
    </div>
  )
}
