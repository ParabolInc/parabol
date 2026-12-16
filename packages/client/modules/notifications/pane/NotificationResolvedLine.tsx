import type {RefObject} from 'react'
import {CALLOUT_TONE_STYLES} from '../../../tiptap/extensions/callout/calloutToneStyles'
import {cn} from '../../../ui/cn'
import CheckCircle from '../../../ui/icons/CheckCircle'

interface Props {
  label: string
  lineRef?: RefObject<HTMLDivElement | null>
}

const NotificationResolvedLine = ({label, lineRef}: Props) => (
  <div
    ref={lineRef}
    role='status'
    tabIndex={-1}
    className={cn(
      'mb-6 flex items-center gap-2 rounded-lg border px-4 py-2.5 font-semibold text-fg-primary text-sm outline-none',
      CALLOUT_TONE_STYLES.tip.frameClass
    )}
  >
    <CheckCircle className={cn('text-xl', CALLOUT_TONE_STYLES.tip.iconClass)} />
    <span className='wrap-break-word min-w-0'>{label}</span>
  </div>
)

export default NotificationResolvedLine
