import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {
  NotificationEventEnum,
  StageTimerModalEndTimeNotifyToggle_teamMember$key
} from '../__generated__/StageTimerModalEndTimeNotifyToggle_teamMember.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import useMutationProps from '../hooks/useMutationProps'
import {listServiceProviders} from '../integrations/platform/integrationServiceProviders'
import {listNotifierServices} from '../integrations/platform/registry'
import NotificationErrorMessage from '../modules/notifications/components/NotificationErrorMessage'
import useSetNotificationWayMutation from '../mutations/useSetNotificationWayMutation'
import Checkbox from './Checkbox'
import PlainButton from './PlainButton/PlainButton'

interface Props {
  teamMember: StageTimerModalEndTimeNotifyToggle_teamMember$key
}

const TIMER_START = 'MEETING_STAGE_TIME_LIMIT_START'
const TIMER_END = 'MEETING_STAGE_TIME_LIMIT_END'

const StageTimerModalEndTimeNotifyToggle = (props: Props) => {
  const {teamMember: teamMemberRef} = props
  const teamMember = useFragment(
    graphql`
      fragment StageTimerModalEndTimeNotifyToggle_teamMember on TeamMember {
        teamId
        services {
          id
          service
          isAvailable
          isConnected
          ...integrationServiceProviders_service @relay(mask: false)
          ... on NotifierIntegrationService {
            notificationEvents
          }
        }
      }
    `,
    teamMemberRef
  )
  const {services, teamId} = teamMember
  const atmosphere = useAtmosphere()
  const mutationProps = useMutationProps({errorDisplay: 'inline'})
  const {error, submitting} = mutationProps
  const [setNotificationWay, isSettingWay] = useSetNotificationWayMutation()
  const chatTools = listNotifierServices(services).map(({definition, integrationService}) => ({
    definition,
    integrationService,
    events: integrationService.notificationEvents ?? []
  }))
  // a webhook posts what was chosen in the viewer's settings. A tool that signs in can be set up and switched from here
  const webhookTools = chatTools.filter(({definition}) => definition.capabilities.notify.webhook)
  const loginTools = chatTools.filter(({definition}) => !definition.capabilities.notify.webhook)
  const notifyingWebhookTools = webhookTools.filter(
    ({integrationService, events}) =>
      integrationService.isConnected && (events.includes(TIMER_START) || events.includes(TIMER_END))
  )
  const isNothingNotifying =
    notifyingWebhookTools.length === 0 &&
    loginTools.every(({integrationService}) => !integrationService.isConnected)

  const onClick = ({definition, integrationService, events}: (typeof loginTools)[number]) => {
    if (submitting || isSettingWay) return
    if (!integrationService.isConnected) {
      const [provider] = listServiceProviders(integrationService)
      const isSignInOpen =
        !!provider && definition.connect(atmosphere, {teamId, mutationProps, provider})
      if (!isSignInOpen)
        mutationProps.onError({message: `Could not find the ${definition.title} app`})
      return
    }
    const isOn = !events.includes(TIMER_START)
    const timerStartEvents: NotificationEventEnum[] = isOn
      ? [...events, TIMER_START]
      : events.filter((event) => event !== TIMER_START)
    const setServiceEvents: Parameters<typeof setNotificationWay>[0]['updater'] = (store) => {
      store.get(integrationService.id)?.setValue(timerStartEvents, 'notificationEvents')
    }
    setNotificationWay({
      variables: {way: definition.service, event: TIMER_START, isOn, teamId},
      optimisticUpdater: setServiceEvents,
      updater: setServiceEvents
    })
  }
  return (
    <div className='flex w-full flex-col'>
      {loginTools
        .filter(
          ({integrationService}) =>
            integrationService.isAvailable && (integrationService.isConnected || isNothingNotifying)
        )
        .map((loginTool) => (
          <PlainButton
            key={loginTool.definition.service}
            className='flex w-full items-center justify-between'
            onClick={() => onClick(loginTool)}
          >
            <Checkbox
              className='mr-2 w-6 select-none text-center text-[18px]'
              active={
                loginTool.integrationService.isConnected && loginTool.events.includes(TIMER_START)
              }
            />
            <div className='min-w-[160px] cursor-pointer select-none py-2 pl-2 text-[14px]'>
              Notify team via {loginTool.definition.title}
            </div>
          </PlainButton>
        ))}
      {notifyingWebhookTools.map(({definition}) => (
        <div key={definition.service} className='select-none py-2 text-center text-[12px] italic'>
          Notifying via {definition.title}
        </div>
      ))}
      <NotificationErrorMessage className='pb-2' error={error} />
    </div>
  )
}

export default StageTimerModalEndTimeNotifyToggle
