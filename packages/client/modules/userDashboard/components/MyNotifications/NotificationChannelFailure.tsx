import useConnectSlack from '../../../../hooks/useConnectSlack'
import {Button} from '../../../../ui/Button/Button'
import type {SlackChannelsFailure} from '../../../../utils/fetchSlackChannels'

interface Props {
  workspaceName: string
  failure: SlackChannelsFailure
  onReload: () => void
}

const NotificationChannelFailure = ({workspaceName, failure, onReload}: Props) => {
  const [connectSlack, submitting] = useConnectSlack()
  const isRefused = failure === 'refused'
  return (
    <div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-1.5 text-[13px] text-fg-secondary leading-5'>
      <p className='m-0 min-w-0 flex-1 basis-48'>
        {isRefused
          ? `Slack no longer accepts Parabol’s access to ${workspaceName}. Reconnect to list its channels.`
          : `The channels of ${workspaceName} could not be loaded.`}
      </p>
      <Button
        variant='outline'
        className='h-7 px-2.5 text-[13px]'
        disabled={submitting}
        onClick={() => (isRefused ? connectSlack(null, onReload) : onReload())}
      >
        {isRefused ? 'Reconnect' : 'Try again'}
      </Button>
    </div>
  )
}

export default NotificationChannelFailure
