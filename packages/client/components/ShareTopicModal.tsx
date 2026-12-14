import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {type PreloadedQuery, useFragment, usePreloadedQuery} from 'react-relay'
import type {ShareTopicModal_viewer$key} from '../__generated__/ShareTopicModal_viewer.graphql'
import type {ShareTopicModalQuery} from '../__generated__/ShareTopicModalQuery.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import useChatChannelList from '../hooks/useChatChannelList'
import useMutationProps from '../hooks/useMutationProps'
import {listServiceProviders} from '../integrations/platform/integrationServiceProviders'
import {getClientIntegration} from '../integrations/platform/registry'
import useShareTopicMutation from '../mutations/useShareTopicMutation'
import {Button} from '../ui/Button/Button'
import {Dialog} from '../ui/Dialog/Dialog'
import {DialogActions} from '../ui/Dialog/DialogActions'
import {DialogContent} from '../ui/Dialog/DialogContent'
import {DialogDescription} from '../ui/Dialog/DialogDescription'
import {DialogTitle} from '../ui/Dialog/DialogTitle'
import {Select} from '../ui/Select/Select'
import {SelectContent} from '../ui/Select/SelectContent'
import {SelectGroup} from '../ui/Select/SelectGroup'
import {SelectItem} from '../ui/Select/SelectItem'
import {SelectTrigger} from '../ui/Select/SelectTrigger'
import {SelectValue} from '../ui/Select/SelectValue'
import findStageById from '../utils/meetings/findStageById'
import getMutationError from '../utils/relay/getMutationError'

interface Props {
  isOpen: boolean
  onClose: () => void
  stageId: string
  meetingId: string
  queryRef: PreloadedQuery<ShareTopicModalQuery>
}

const ShareTopicModalViewerFragment = graphql`
  fragment ShareTopicModal_viewer on User @argumentDefinitions(meetingId: {type: "ID!"}) {
    notificationSettings {
      connections {
        service
        connectionId
        accountId
        directChannelId
        accessToken
      }
    }
    meeting(meetingId: $meetingId) {
      teamId
      viewerMeetingMember {
        teamMember {
          services {
            service
            isConnected
            ...integrationServiceProviders_service @relay(mask: false)
            ... on NotifierIntegrationService {
              notificationChannel {
                connectionId
                channelId
              }
            }
          }
        }
      }
      phases {
        phaseType
        stages {
          id
          ... on RetroDiscussStage {
            reflectionGroup {
              title
            }
          }
        }
      }
    }
  }
`

const query = graphql`
  query ShareTopicModalQuery($meetingId: ID!) {
    viewer {
      ...ShareTopicModal_viewer @arguments(meetingId: $meetingId)
    }
  }
`

type Integration = 'slack'

const ShareTopicModal = (props: Props) => {
  const {isOpen, onClose, queryRef, meetingId, stageId} = props
  const atmosphere = useAtmosphere()
  const [commit, shareTopicSubmitting] = useShareTopicMutation()
  const {
    submitting: slackOAuthSubmitting,
    submitMutation,
    onError,
    onCompleted
  } = useMutationProps()
  const data = usePreloadedQuery<ShareTopicModalQuery>(query, queryRef)
  const viewer = useFragment<ShareTopicModal_viewer$key>(ShareTopicModalViewerFragment, data.viewer)
  const {meeting} = viewer

  const stage = findStageById(meeting?.phases, stageId)?.stage
  const topicTitle = stage?.reflectionGroup?.title ?? ''

  const slackDefinition = getClientIntegration('slack')
  const slack = meeting?.viewerMeetingMember?.teamMember.services.find(
    ({service}) => service === slackDefinition.service
  )
  const isSlackConnected = !!slack?.isConnected
  const slackTeamChannel = slack?.notificationChannel
  const slackDefaultTeamChannelId = slackTeamChannel?.channelId
  const slackConnection = viewer.notificationSettings.connections.find(
    ({connectionId}) => connectionId === slackTeamChannel?.connectionId
  )
  const slackChannels = useChatChannelList(slackConnection)
  const channelsLoading = slackChannels.length === 0 && isSlackConnected
  const isLoading = slackOAuthSubmitting || shareTopicSubmitting

  const defaultSelectedIntegration = isSlackConnected ? 'slack' : ''
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | ''>(
    defaultSelectedIntegration
  )
  const [selectedChannel, setSelectedChannel] = useState<string>(slackDefaultTeamChannelId ?? '')

  if (!meeting) {
    return null
  }

  const {teamId} = meeting

  const onIntegrationChange = (integration: Integration) => {
    if (integration === 'slack') {
      if (isSlackConnected) {
        setSelectedIntegration('slack')
      } else {
        const [provider] = slack ? listServiceProviders(slack) : []
        const isSignInOpen =
          !!provider &&
          slackDefinition.connect(atmosphere, {
            teamId,
            provider,
            mutationProps: {
              submitting: slackOAuthSubmitting,
              submitMutation,
              onError,
              onCompleted: (res, errors) => {
                onCompleted(res, errors)
                if (!getMutationError(res, errors)) setSelectedIntegration('slack')
              }
            }
          })
        if (!isSignInOpen) onError({message: `Could not find the ${slackDefinition.title} app`})
      }
    }
  }

  const onChannelChange = (channel: string) => {
    setSelectedChannel(channel)
  }

  const onShare = () => {
    commit(
      {
        variables: {
          stageId,
          meetingId,
          channelId: selectedChannel
        }
      },
      {
        onSuccess: () => {
          const channel = slackChannels.find((channel) => channel.id === selectedChannel)
          atmosphere.eventEmitter.emit('addSnackbar', {
            key: `topicShared`,
            autoDismiss: 5,
            message: `"${topicTitle}" has been shared to ${channel?.name}`,
            action: {
              label: `View message`,
              callback: () => {
                const url = slackDefinition.capabilities.notify?.getChannelUrl?.(
                  slackConnection?.accountId ?? '',
                  selectedChannel
                )
                window.open(url, '_blank', 'noopener')?.focus()
              }
            }
          })
          onClose()
        }
      }
    )
  }

  const comingSoonBadge = (
    <div className='flex items-center justify-center rounded-full bg-surface-well px-3 py-1'>
      <div className='text-center font-semibold text-fg-secondary text-xs'>coming soon</div>
    </div>
  )

  const connectButton = (
    <div className='flex cursor-pointer items-center justify-center rounded-md border bg-surface-card px-3 py-1'>
      <div className='text-center font-semibold text-fg-primary text-xs'>connect</div>
    </div>
  )

  const labelStyles = `w-[110px] text-left text-sm font-semibold`
  const fieldsetStyles = `mx-0 mb-[15px] mb-2 flex items-center gap-5 p-0`

  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='z-10'>
        <DialogTitle>Share topic</DialogTitle>
        <DialogDescription>
          Where would you like to share the topic "{topicTitle}"?
        </DialogDescription>

        <fieldset className={fieldsetStyles}>
          <label className={labelStyles}>Integration</label>
          <Select
            onValueChange={onIntegrationChange}
            value={selectedIntegration}
            disabled={isLoading}
          >
            <SelectTrigger>
              {selectedIntegration !== '' ? (
                <SelectValue />
              ) : (
                <span className='text-fg-muted'>Select Integration</span>
              )}
            </SelectTrigger>
            {/* popper: there is no selection to anchor item-aligned positioning to */}
            <SelectContent position='popper'>
              <SelectGroup>
                <SelectItem value='slack' endAdornment={!isSlackConnected ? connectButton : null}>
                  Slack
                </SelectItem>
                <SelectItem
                  value='teams'
                  disabled={true}
                  endAdornment={comingSoonBadge}
                  className='data-disabled:opacity-100'
                >
                  Teams
                </SelectItem>
                <SelectItem
                  value='mattermost'
                  disabled={true}
                  endAdornment={comingSoonBadge}
                  className='data-disabled:opacity-100'
                >
                  Mattermost
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </fieldset>

        <fieldset className={fieldsetStyles}>
          <label className={labelStyles}>Channel</label>
          <Select
            onValueChange={onChannelChange}
            value={selectedChannel}
            disabled={isLoading || channelsLoading || selectedIntegration === ''}
          >
            <SelectTrigger isLoading={channelsLoading}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {selectedIntegration === 'slack' &&
                  slackChannels.map((channel) => (
                    <SelectItem value={channel.id} key={channel.id}>
                      {channel.name}
                    </SelectItem>
                  ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </fieldset>
        <DialogActions>
          <Button variant='outline' size='md' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='primary'
            size='md'
            onClick={onShare}
            disabled={isLoading || channelsLoading}
          >
            Share
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default ShareTopicModal
