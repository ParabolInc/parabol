import {CALLOUT_TONE_STYLES} from '../../../tiptap/extensions/callout/calloutToneStyles'
import {cn} from '../../../ui/cn'
import CheckCircle from '../../../ui/icons/CheckCircle'

interface Props {
  label: string
}

const NotificationResolvedLine = ({label}: Props) => (
  <div
    role='status'
    className={cn(
      'mb-6 flex items-center gap-2 rounded-lg border px-4 py-2.5 font-semibold text-fg-primary text-sm',
      CALLOUT_TONE_STYLES.tip.frameClass
    )}
  >
    <CheckCircle className={cn('text-xl', CALLOUT_TONE_STYLES.tip.iconClass)} />
    {label}
  </div>
)

export default NotificationResolvedLine
