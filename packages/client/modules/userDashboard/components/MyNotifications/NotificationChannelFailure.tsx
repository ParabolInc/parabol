import type {ChatChannelsFailure} from '../../../../integrations/platform/ClientIntegrationDefinition'
import {Button} from '../../../../ui/Button/Button'
import useConnectIntegration from '../MyIntegrations/useConnectIntegration'
import type {ChatLoginTool} from './chatChannelOptions'

interface Props {
  workspaceName: string
  failure: ChatChannelsFailure
  /** What signs in to the workspace's chat tool again */
  loginTool: ChatLoginTool | undefined
  onReload: () => void
}

const NotificationChannelFailure = ({workspaceName, failure, loginTool, onReload}: Props) => {
  const [connect, submitting] = useConnectIntegration([])
  const isRefused = failure === 'refused' && !!loginTool
  return (
    <div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-1.5 text-[13px] text-fg-secondary leading-5'>
      <p className='m-0 min-w-0 flex-1 basis-48'>
        {isRefused
          ? `${loginTool.definition.title} no longer accepts Parabol’s access to ${workspaceName}. Reconnect to list its channels.`
          : `The channels of ${workspaceName} could not be loaded.`}
      </p>
      <Button
        variant='outline'
        className='h-7 px-2.5 text-[13px]'
        disabled={submitting}
        onClick={() =>
          isRefused
            ? connect(loginTool.provider, {teamId: null, onConnected: onReload})
            : onReload()
        }
      >
        {isRefused ? 'Reconnect' : 'Try again'}
      </Button>
    </div>
  )
}

export default NotificationChannelFailure
