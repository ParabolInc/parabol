import type {CSSProperties} from 'react'
import mattermostMark from '../../../../styles/theme/images/graphics/mattermost.svg'
import msTeamsMark from '../../../../styles/theme/images/graphics/msteams.svg'
import slackMark from '../../../../styles/theme/images/graphics/slack-color.svg'
import {cn} from '../../../../ui/cn'
import {Computer, Email, Notifications} from '../../../../ui/icons'
import type {NotificationWay} from './notificationSettingsTypes'

interface Props {
  way: NotificationWay
  isOn: boolean
  className?: string
}

const offClassName = 'text-slate-400 dark:text-[#5f578e]'
const onClassNames = {
  app: 'text-grape-600 dark:text-lilac-300',
  email: 'text-sky-600 dark:text-sky-300',
  push: 'text-jade-700 dark:text-jade-300',
  mattermost: 'text-[#1c58d9] dark:text-[#6c9bff]'
}
const brandMarks = {slack: slackMark, mattermost: mattermostMark, msTeams: msTeamsMark}
const materialIcons = {app: Notifications, email: Email, push: Computer}

const NotificationWayIcon = ({way, isOn, className}: Props) => {
  if (way === 'app' || way === 'email' || way === 'push') {
    const Icon = materialIcons[way]
    return (
      <Icon className={cn('text-[18px]', isOn ? onClassNames[way] : offClassName, className)} />
    )
  }
  if (isOn && way !== 'mattermost') {
    return <img src={brandMarks[way]} alt='' className={cn('size-[1em] text-[18px]', className)} />
  }
  return (
    <span
      aria-hidden
      className={cn(
        'mask-contain mask-center mask-no-repeat inline-block size-[1em] bg-current text-[18px] [mask-image:var(--brand-mark)]',
        isOn ? onClassNames.mattermost : offClassName,
        className
      )}
      style={{'--brand-mark': `url("${brandMarks[way]}")`} as CSSProperties}
    />
  )
}

export default NotificationWayIcon
