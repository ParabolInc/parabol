import type {ReactNode, RefObject} from 'react'
import type {CalloutTone} from '../../shared/tiptap/calloutTones'
import {CALLOUT_TONE_STYLES} from '../../tiptap/extensions/callout/calloutToneStyles'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import Close from '../../ui/icons/Close'
import type {IconComponent} from '../../ui/icons/IconComponent'

interface Props {
  tone: Extract<CalloutTone, 'tip' | 'warning'>
  icon: IconComponent
  title: string
  body: string
  action?: ReactNode
  titleRef?: RefObject<HTMLHeadingElement | null>
  onDismiss?: () => void
}

const ActivitiesCallout = (props: Props) => {
  const {tone, icon: Icon, title, body, action, titleRef, onDismiss} = props
  const {frameClass, iconClass} = CALLOUT_TONE_STYLES[tone]
  return (
    <section
      className={cn(
        'mx-5 mt-4 flex items-center gap-4 rounded-lg border py-4 pl-5',
        onDismiss ? 'pr-3' : 'pr-5',
        frameClass
      )}
    >
      <Icon className={cn('shrink-0 text-2xl', iconClass)} />
      <div className='flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-3'>
        <div className='min-w-0 flex-1 basis-56'>
          <h2
            ref={titleRef}
            tabIndex={titleRef ? -1 : undefined}
            className={cn(
              'm-0 font-semibold text-base text-fg-primary leading-6',
              titleRef && 'outline-none'
            )}
          >
            {title}
          </h2>
          <p className='wrap-break-word m-0 text-fg-secondary text-sm leading-5'>{body}</p>
        </div>
        {action}
      </div>
      {onDismiss && (
        <Button
          variant='flat'
          shape='icon'
          aria-label='Dismiss'
          onClick={onDismiss}
          className={cn('size-8 shrink-0 text-fg-secondary', focusOutlineClassName)}
        >
          <Close className='text-xl' />
        </Button>
      )}
    </section>
  )
}

export default ActivitiesCallout
