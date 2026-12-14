import {Link} from '@tanstack/react-router'
import {notifierClientIntegrations} from '../../../../integrations/platform/registry'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'
import {Button} from '../../../../ui/Button/Button'
import useConnectIntegration from '../MyIntegrations/useConnectIntegration'
import type {ChatLoginTool} from './chatChannelOptions'

interface Props {
  teamId: string
  /** The chat tool to offer, when one can sign in from here */
  loginTool: ChatLoginTool | undefined
}

const ConnectChatToolPrompt = ({teamId, loginTool}: Props) => {
  const [connect, submitting] = useConnectIntegration([])
  if (!loginTool) {
    const webhookTitles = notifierClientIntegrations.flatMap(({title, capabilities}) => {
      const {webhook} = capabilities.notify
      return webhook && !webhook.isDisabled() ? title : []
    })
    return (
      <p className='m-0 text-fg-secondary text-sm leading-5'>
        No chat tool is connected yet.
        {webhookTitles.length > 0 && (
          <>
            {' '}
            Add a {webhookTitles.join(' or ')} webhook in{' '}
            <Link to='/me/integrations' className={accentTextLinkClassName}>
              Integrations
            </Link>
            .
          </>
        )}
      </p>
    )
  }
  const {definition, provider} = loginTool
  return (
    <div className='flex flex-wrap items-center gap-3 rounded-md border border-hairline p-3 text-sm leading-5'>
      <p className='m-0 min-w-0 flex-1 basis-48 text-fg-secondary'>
        No chat tool is connected yet. Connecting {definition.title} here sets this team’s channel
        only.
      </p>
      <Button
        variant='outline'
        size='md'
        disabled={submitting}
        onClick={() => connect(provider, {teamId})}
      >
        Connect {definition.title}
      </Button>
    </div>
  )
}

export default ConnectChatToolPrompt
