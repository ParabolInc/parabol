import {Link} from '@tanstack/react-router'
import {useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useConnectSlack from '../../../../hooks/useConnectSlack'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'
import AddChatConnectionDialog from './AddChatConnectionDialog'
import ChatConnectionRow from './ChatConnectionRow'
import {type ChatTool, isWebhookTool} from './chatTools'
import DisconnectChatDialog from './DisconnectChatDialog'
import getChatConnectionLabel from './getChatConnectionLabel'
import getChatConnectionOptions from './getChatConnectionOptions'
import getTeamsWithoutSlack from './getTeamsWithoutSlack'
import IntegrationOptionsMenu from './IntegrationOptionsMenu'
import type {ChatConnection, ViewerTeam} from './integrationLoginTypes'
import WebhookDialog from './WebhookDialog'

interface Props {
  tool: ChatTool
  connections: readonly ChatConnection[]
  viewerTeams: readonly ViewerTeam[]
}

type ChatDialog = 'add' | 'changeWebhookUrl' | 'disconnect'

const ChatConnectionCard = ({tool, connections, viewerTeams}: Props) => {
  const atmosphere = useAtmosphere()
  const [connectSlack] = useConnectSlack()
  const [openDialog, setOpenDialog] = useState<ChatDialog | null>(null)
  // kept after a dialog closes, so it doesn't empty while it fades out
  const [dialogConnection, setDialogConnection] = useState<ChatConnection | null>(null)
  const openConnectionDialog = (dialog: ChatDialog) => (connection: ChatConnection) => {
    setDialogConnection(connection)
    setOpenDialog(dialog)
  }
  const reconnect = ({name}: ChatConnection) =>
    connectSlack(null, () =>
      atmosphere.eventEmitter.emit('addSnackbar', {
        key: 'slackReconnected',
        message: `${name} is connected again`,
        autoDismiss: 5
      })
    )
  const optionsOf = (connection: ChatConnection) =>
    getChatConnectionOptions(connection, {
      onReconnect: reconnect,
      onChangeWebhookUrl: openConnectionDialog('changeWebhookUrl'),
      onDisconnect: openConnectionDialog('disconnect')
    })
  const canAdd = isWebhookTool(tool) || getTeamsWithoutSlack(viewerTeams).length > 0
  const addOptions = canAdd
    ? [
        {
          label: isWebhookTool(tool) ? 'Add another webhook' : 'Add another workspace',
          onSelect: () => setOpenDialog('add')
        }
      ]
    : []
  const [onlyConnection] = connections.length === 1 ? connections : []
  const closeDialog = () => setOpenDialog(null)
  return (
    <section className='mb-3 rounded-lg border border-hairline bg-surface-card'>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pr-3 pl-4'>
        <div className='flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline [&>svg]:size-6'>
          {tool.logo}
        </div>
        <h2 className='m-0 min-w-0 flex-1 truncate font-semibold text-base leading-6'>
          {tool.title}
        </h2>
        <div className='order-last basis-full pl-12 sm:order-none sm:basis-auto sm:pl-0'>
          <Link to='/me/notifications' className={accentTextLinkClassName}>
            Notification settings
          </Link>
        </div>
        <IntegrationOptionsMenu
          ariaLabel={`${tool.title} options`}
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
        tool={tool}
        viewerTeams={viewerTeams}
      />
      {isWebhookTool(tool) && (
        <WebhookDialog
          isOpen={openDialog === 'changeWebhookUrl'}
          onClose={closeDialog}
          tool={tool}
          connection={dialogConnection}
          viewerTeams={viewerTeams}
        />
      )}
      <DisconnectChatDialog
        isOpen={openDialog === 'disconnect'}
        onClose={closeDialog}
        tool={tool}
        connection={dialogConnection}
        viewerTeams={viewerTeams}
      />
    </section>
  )
}

export default ChatConnectionCard
