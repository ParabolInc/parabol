import {useId} from 'react'
import type {FeatureLaunchStatus} from '../hooks/useFeatureLaunch'
import {cn} from '../ui/cn'
import {Info} from '../ui/icons'
import {Switch} from '../ui/Switch/Switch'
import {Tooltip} from '../ui/Tooltip/Tooltip'
import {TooltipContent} from '../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../ui/Tooltip/TooltipTrigger'
import LaunchRing from './LaunchRing'
import PlainButton from './PlainButton/PlainButton'

interface Props {
  active: boolean
  className?: string
  label: string
  tooltip: string
  launch?: FeatureLaunchStatus
  onClick: () => void
}

const NewMeetingSettingsSwitchRow = (props: Props) => {
  const {active, className, label, tooltip, launch = 'off', onClick} = props
  const switchId = useId()
  return (
    <div
      className={cn(
        'relative flex min-h-8 items-center gap-1.5 text-fg-primary text-sm',
        className
      )}
    >
      <LaunchRing status={launch} className='-inset-x-2 -inset-y-0.5 rounded-lg' />
      <label htmlFor={switchId} className='cursor-pointer select-none'>
        {label}
      </label>
      <Tooltip>
        <TooltipTrigger asChild>
          <PlainButton
            aria-label={`About ${label}`}
            className='inline-flex rounded-md text-fg-muted hover:text-fg-secondary focus-visible:ring-2 focus-visible:ring-accent'
          >
            <Info className='text-base' />
          </PlainButton>
        </TooltipTrigger>
        <TooltipContent className='max-w-64 whitespace-normal'>{tooltip}</TooltipContent>
      </Tooltip>
      <Switch id={switchId} isChecked={active} onChange={onClick} className='ml-auto' />
    </div>
  )
}

export default NewMeetingSettingsSwitchRow
