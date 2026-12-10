import {CALLOUT_TONE_STYLES} from '../../tiptap/extensions/callout/calloutToneStyles'
import {cn} from '../../ui/cn'
import CheckCircle from '../../ui/icons/CheckCircle'
import type {NotificationContentAction} from './content/NotificationContent'
import getNotificationRowMeta from './getNotificationRowMeta'

interface Props {
  time: string
  place: string | null
  action?: NotificationContentAction | null
  resolvedLabel?: string
  statusLabel?: string
}

const NotificationRowMeta = ({time, place, action, resolvedLabel, statusLabel}: Props) => (
  <div className='mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-secondary leading-[18px]'>
    <span className='wrap-break-word min-w-0'>{getNotificationRowMeta(time, place)}</span>
    {resolvedLabel ? (
      <span className='flex items-center gap-1 text-fg-primary'>
        <CheckCircle className={cn('text-base', CALLOUT_TONE_STYLES.tip.iconClass)} />
        {resolvedLabel}
      </span>
    ) : statusLabel ? (
      <span>{statusLabel}</span>
    ) : (
      action && (
        <span className='font-semibold text-accent-strong'>
          {action.shortLabel ?? action.label}
        </span>
      )
    )}
  </div>
)

export default NotificationRowMeta
