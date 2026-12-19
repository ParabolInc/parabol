import {Link} from '@tanstack/react-router'
import {useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'
import AddChatConnectionDialog from './AddChatConnectionDialog'
import ChatConnectionRow from './ChatConnectionRow'
import DisconnectChatDialog from './DisconnectChatDialog'
import getChatConnectionLabel from './getChatConnectionLabel'
import getChatConnectionOptions from './getChatConnectionOptions'
import IntegrationOptionsMenu from './IntegrationOptionsMenu'
import type {ChatConnection, LoginProvider, ViewerTeam} from './integrationLoginTypes'
import useAddChatConnection from './useAddChatConnection'
import useConnectIntegration from './useConnectIntegration'
import WebhookDialog from './WebhookDialog'

interface Props {
  definition: NotifierClientIntegration
  connections: readonly ChatConnection[]
  /** What the chat tool signs in with. A webhook has none of its own */
  provider: LoginProvider | undefined
  viewerTeams: readonly ViewerTeam[]
}

type ChatDialog = 'add' | 'changeWebhookUrl' | 'disconnect'

const ChatConnectionCard = ({definition, connections, provider, viewerTeams}: Props) => {
  const atmosphere = useAtmosphere()
  const [connect] = useConnectIntegration(viewerTeams)
  const {Icon, title} = definition
  const isWebhook = !!definition.capabilities.notify.webhook
  const [openDialog, setOpenDialog] = useState<ChatDialog | null>(null)
  // kept after a dialog closes, so it doesn't empty while it fades out
  const [dialogConnection, setDialogConnection] = useState<ChatConnection | null>(null)
  const openConnectionDialog = (dialog: ChatDialog) => (connection: ChatConnection) => {
    setDialogConnection(connection)
    setOpenDialog(dialog)
  }
  // signing in again from the viewer's settings renews the login and moves no channel
  const reconnect = (loginProvider: LoginProvider) => (connection: ChatConnection) =>
    connect(loginProvider, {
      teamId: null,
      onConnected: () =>
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'chatToolReconnected',
          message: `${connection.name} is connected again`,
          autoDismiss: 5
        })
    })
  const optionsOf = (connection: ChatConnection) =>
    getChatConnectionOptions(connection, {
      onReconnect: provider && reconnect(provider),
      onChangeWebhookUrl: openConnectionDialog('changeWebhookUrl'),
      onDisconnect: openConnectionDialog('disconnect')
    })
  const addChatConnection = useAddChatConnection({
    definition,
    provider,
    viewerTeams,
    openDialog: () => setOpenDialog('add')
  })
  const addOptions =
    isWebhook || provider
      ? [
          {
            label: isWebhook ? 'Add another webhook' : 'Add another workspace',
            onSelect: addChatConnection
          }
        ]
      : []
  const [onlyConnection] = connections.length === 1 ? connections : []
  const closeDialog = () => setOpenDialog(null)
  return (
    <section className='mb-3 rounded-lg border border-hairline bg-surface-card'>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pr-3 pl-4'>
        <div className='flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline [&>svg]:size-6'>
          <Icon />
        </div>
        <h2 className='m-0 min-w-0 flex-1 truncate font-semibold text-base leading-6'>{title}</h2>
        <div className='order-last basis-full pl-12 sm:order-none sm:basis-auto sm:pl-0'>
          <Link to='/me/notifications' className={accentTextLinkClassName}>
            Notification settings
          </Link>
        </div>
        <IntegrationOptionsMenu
          ariaLabel={`${title} options`}
          options={onlyConnection ? [...addOptions, ...optionsOf(onlyConnection)] : addOptions}
        />
      </div>
      <ul className='m-0 list-none p-0 pb-2.5'>
        {connections.map((connection) => (
          <ChatConnectionRow
            key={connection.connectionId}
            {...getChatConnectionLabel(connection, viewerTeams)}
            options={onlyConnection ? [] : optionsOf(connection)}
          />
        ))}
      </ul>
      <AddChatConnectionDialog
        isOpen={openDialog === 'add'}
        onClose={closeDialog}
        definition={definition}
        provider={provider}
        viewerTeams={viewerTeams}
      />
      {isWebhook && (
        <WebhookDialog
          isOpen={openDialog === 'changeWebhookUrl'}
          onClose={closeDialog}
          definition={definition}
          connection={dialogConnection}
          viewerTeams={viewerTeams}
        />
      )}
      <DisconnectChatDialog
        isOpen={openDialog === 'disconnect'}
        onClose={closeDialog}
        definition={definition}
        connection={dialogConnection}
        viewerTeams={viewerTeams}
      />
    </section>
  )
}

export default ChatConnectionCard
