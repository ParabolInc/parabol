import type {ReactNode} from 'react'
import {CALLOUT_TONE_STYLES} from '../../../tiptap/extensions/callout/calloutToneStyles'
import {cn} from '../../../ui/cn'
import type {IconComponent} from '../../../ui/icons/IconComponent'

interface Props {
  icon: IconComponent
  children: ReactNode
  className?: string
}

const NotificationPaneNote = ({icon: Icon, children, className}: Props) => (
  <p
    className={cn(
      'm-0 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-fg-primary text-sm leading-[22px]',
      CALLOUT_TONE_STYLES.plain.frameClass,
      className
    )}
  >
    <Icon className={cn('mt-0.5 shrink-0 text-lg', CALLOUT_TONE_STYLES.plain.iconClass)} />
    <span className='wrap-break-word min-w-0'>{children}</span>
  </p>
)

export default NotificationPaneNote
