import {cn} from '../../../../ui/cn'
import {RadioGroup, RadioGroupItem} from '../../../../ui/RadioGroup/RadioGroup'
import NotificationGrid from './NotificationGrid'
import type {
  NotificationEvent,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'

interface Props {
  hasOwnChoices: boolean
  onHasOwnChoicesChange: (hasOwnChoices: boolean) => void
  eventSettings: readonly NotificationEventSetting[]
  ways: readonly NotificationWay[]
  onWayChange: (way: NotificationWay, events: NotificationEvent[]) => void
}

const radioLabelClassName = 'flex min-h-8 cursor-pointer items-center gap-2.5'

const TeamNotificationWays = (props: Props) => {
  const {hasOwnChoices, onHasOwnChoicesChange, eventSettings, ways, onWayChange} = props
  return (
    <>
      <h3 className='m-0 mt-5 mb-1 font-semibold text-sm leading-5'>What it sends</h3>
      <RadioGroup
        aria-label='What it sends'
        value={hasOwnChoices ? 'own' : 'allTeams'}
        onValueChange={(value) => onHasOwnChoicesChange(value === 'own')}
        className='gap-0 text-sm sm:flex-row sm:gap-6'
      >
        <label className={radioLabelClassName}>
          <RadioGroupItem value='allTeams' />
          Same as all teams
        </label>
        <label className={radioLabelClassName}>
          <RadioGroupItem value='own' />
          Different for this team
        </label>
      </RadioGroup>
      <div className={cn('mt-2 text-sm', !hasOwnChoices && 'opacity-50')}>
        <NotificationGrid
          eventSettings={eventSettings}
          ways={ways}
          isDisabled={!hasOwnChoices}
          hidesChatNotes
          onWayChange={onWayChange}
        />
      </div>
    </>
  )
}

export default TeamNotificationWays
