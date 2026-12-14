import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamHealthReminderPrompt_meeting$key} from '~/__generated__/TeamHealthReminderPrompt_meeting.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import {listServiceProviders} from '../../integrations/platform/integrationServiceProviders'
import {listNotifierServices} from '../../integrations/platform/registry'
import NotificationErrorMessage from '../../modules/notifications/components/NotificationErrorMessage'
import {Button} from '../../ui/Button/Button'
import TeamHealthReminderStatus from './TeamHealthReminderStatus'

interface Props {
  meeting: TeamHealthReminderPrompt_meeting$key
}

const TeamHealthReminderPrompt = (props: Props) => {
  const {meeting: meetingRef} = props
  const meeting = useFragment(
    graphql`
      fragment TeamHealthReminderPrompt_meeting on TeamHealthMeeting {
        teamId
        meetingSeriesId
        scheduledEndTime
        viewerMeetingMember {
          teamMember {
            services {
              service
              isAvailable
              isConnected
              ...integrationServiceProviders_service @relay(mask: false)
              ... on NotifierIntegrationService {
                notificationEvents
              }
            }
          }
          ... on TeamHealthMeetingMember {
            isSpectating
          }
        }
      }
    `,
    meetingRef
  )
  const {teamId, meetingSeriesId, scheduledEndTime, viewerMeetingMember} = meeting
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const mutationProps = useMutationProps({errorDisplay: 'inline'})
  const {submitting, error} = mutationProps
  // a spectator (usually the lead) is not nudged personally, so what they care about is the team
  const isSpectating = !!viewerMeetingMember?.isSpectating
  const chatTools = listNotifierServices(viewerMeetingMember?.teamMember.services ?? [])
  const connectedTools = chatTools.filter(({integrationService}) => integrationService.isConnected)
  // A webhook has no way to reach one person, so its reminder is the post in the team's channel.
  // A tool that signs in messages each respondent themselves, and its channel post follows what the member chose for a meeting starting
  const remindingTools = connectedTools.filter(({definition, integrationService}) => {
    const isWebhook = !!definition.capabilities.notify.webhook
    const reminderEvent = isSpectating && !isWebhook ? 'meetingStart' : 'TEAM_HEALTH_RESPONSE_DUE'
    return integrationService.notificationEvents?.includes(reminderEvent)
  })
  const availableTools = chatTools.filter(({integrationService}) => integrationService.isAvailable)
  if (!meetingSeriesId || !scheduledEndTime) return null
  if (connectedTools.length > 0) {
    const isOn = remindingTools.length > 0
    return (
      <TeamHealthReminderStatus
        definitions={(isOn ? remindingTools : connectedTools).map(({definition}) => definition)}
        isOn={isOn}
        isSpectating={isSpectating}
      />
    )
  }
  if (availableTools.length === 0) return null

  const onConnect = ({definition, integrationService}: (typeof availableTools)[number]) => {
    if (definition.capabilities.notify.webhook) {
      navigate({to: '/me/integrations'})
      return
    }
    if (submitting) return
    const [provider] = listServiceProviders(integrationService)
    const isSignInOpen =
      !!provider && definition.connect(atmosphere, {teamId, mutationProps, provider})
    if (!isSignInOpen)
      mutationProps.onError({message: `Could not find the ${definition.title} app`})
  }

  return (
    <div className='mt-4 flex flex-col items-center gap-2 text-fg-muted text-sm'>
      <span>
        {isSpectating ? 'Remind your team before this closes' : 'Get a reminder before this closes'}
      </span>
      <div className='flex flex-wrap items-center justify-center gap-2'>
        {availableTools.map((chatTool) => {
          const {Icon, service, shortTitle, title, capabilities} = chatTool.definition
          return (
            <Button
              key={service}
              variant='outline'
              size='md'
              className='gap-2'
              disabled={!capabilities.notify.webhook && submitting}
              onClick={() => onConnect(chatTool)}
            >
              <Icon className='size-5' />
              {shortTitle ?? title}
            </Button>
          )
        })}
      </div>
      <NotificationErrorMessage error={error} />
    </div>
  )
}

export default TeamHealthReminderPrompt
