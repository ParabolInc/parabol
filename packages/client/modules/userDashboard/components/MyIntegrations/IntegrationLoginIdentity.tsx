import {cn} from '../../../../ui/cn'

// Tells a user's logins for one service apart at a glance; the account name beside it carries the meaning
const AVATAR_COLOR_CLASS_NAMES = ['bg-sky-600', 'bg-grape-600', 'bg-jade-700', 'bg-gold-700']
const LONE_LOGIN_COLOR_CLASS_NAME = 'bg-slate-700'

interface Props {
  /** Null when the service has not said what the account is called */
  name: string | null
  viewerInitials: string
  /** The login's place among the service's logins; absent for a service's only login */
  loginIndex?: number
  className?: string
}

const IntegrationLoginIdentity = ({name, viewerInitials, loginIndex, className}: Props) => {
  const colorClassName =
    loginIndex === undefined
      ? LONE_LOGIN_COLOR_CLASS_NAME
      : AVATAR_COLOR_CLASS_NAMES[loginIndex % AVATAR_COLOR_CLASS_NAMES.length]
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <span
        aria-hidden='true'
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full font-semibold text-[10px] text-white tracking-wide',
          colorClassName
        )}
      >
        {viewerInitials}
      </span>
      <span className='truncate font-medium'>{name ?? 'Connected'}</span>
    </div>
  )
}

export default IntegrationLoginIdentity
