import {Link} from '@tanstack/react-router'
import {Notifications, NotificationsOff} from '~/ui/icons'
import type {NotifierClientIntegration} from '../../integrations/platform/registry'

interface Props {
  /** The chat tools that remind, or that could once reminders are turned on */
  definitions: readonly NotifierClientIntegration[]
  isOn: boolean
  isSpectating: boolean
}

const TeamHealthReminderStatus = (props: Props) => {
  const {definitions, isOn, isSpectating} = props
  const label = isSpectating
    ? isOn
      ? 'Your team gets a reminder the day before this closes'
      : 'Reminders are disabled'
    : isOn
      ? "You'll get a reminder the day before this closes"
      : 'Your team health reminders are disabled'
  const rowClassName = 'mt-4 flex flex-wrap items-center justify-center gap-2 text-fg-muted text-sm'
  const iconsClassName = 'flex items-center gap-1.5'
  if (!isOn) {
    return (
      <Link
        to='/me/notifications'
        className={`${rowClassName} rounded-sm hover:text-fg-secondary hover:underline focus-visible:outline-accent`}
      >
        <NotificationsOff fontSize='small' />
        <span>{label}</span>
        <span className={iconsClassName}>
          {definitions.map(({Icon, service}) => (
            <Icon key={service} className='size-4' />
          ))}
        </span>
      </Link>
    )
  }
  return (
    <div className={rowClassName}>
      <Notifications fontSize='small' />
      <span>{label}</span>
      <span className={iconsClassName}>
        {definitions.map(({Icon, service, shortTitle, title}) => (
          <Link
            key={service}
            to='/me/notifications'
            title={`${shortTitle ?? title} notification settings`}
            className='rounded-sm hover:opacity-80 focus-visible:outline-accent'
          >
            <Icon className='size-4' />
          </Link>
        ))}
      </span>
    </div>
  )
}

export default TeamHealthReminderStatus
