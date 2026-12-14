import {useEffect, useRef, useState} from 'react'
import {Input} from '../../../../ui/Input/Input'
import {RadioGroup} from '../../../../ui/RadioGroup/RadioGroup'
import ConnectChatToolPrompt from './ConnectChatToolPrompt'
import type {ChatChannelOption, ChatChannels} from './chatChannelOptions'
import NotificationChannelPickerGroup from './NotificationChannelPickerGroup'
import NotificationChannelPickerItem from './NotificationChannelPickerItem'
import type {ChatConnection} from './notificationSettingsTypes'

interface Props {
  connections: readonly ChatConnection[]
  chatChannels: ChatChannels
  savedOptions: readonly ChatChannelOption[]
  value: string
  onChange: (value: string) => void
  defaultLabel?: string
  connectTeamId: string
}

const NotificationChannelPicker = (props: Props) => {
  const {connections, chatChannels, savedOptions, value, onChange, defaultLabel, connectTeamId} =
    props
  const [search, setSearch] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const listedConnectionCount = Object.keys(chatChannels.optionsByConnectionId).length
  useEffect(() => {
    const list = listRef.current
    const pickedRow = list?.querySelector('[data-state=checked]')?.closest('label')
    if (list && pickedRow) list.scrollTop = pickedRow.offsetTop - list.offsetTop - 72
  }, [listedConnectionCount])
  const {optionsByConnectionId, failuresByConnectionId, loginTools, reload} = chatChannels
  const optionsOf = (connectionId: string) => {
    const listedOptions = optionsByConnectionId[connectionId] ?? []
    const unlistedSavedOptions = savedOptions.filter(
      (savedOption) =>
        savedOption.connectionId === connectionId &&
        !listedOptions.some(({key}) => key === savedOption.key)
    )
    return [...unlistedSavedOptions, ...listedOptions].filter(({label}) =>
      label.toLowerCase().includes(search.trim().toLowerCase())
    )
  }
  return (
    <div>
      <h3 className='m-0 mb-2 font-semibold text-sm leading-5'>Posts to</h3>
      {connections.length === 0 ? (
        <ConnectChatToolPrompt teamId={connectTeamId} loginTool={loginTools[0]} />
      ) : (
        <>
          <Input
            type='search'
            aria-label='Search channels'
            placeholder='Search channels'
            maxLength={80}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className='h-9 text-base sm:text-sm'
          />
          <RadioGroup
            ref={listRef}
            aria-label='Posts to'
            value={value}
            onValueChange={onChange}
            className='mt-2 h-44 gap-0 overflow-y-auto rounded-md border border-hairline p-1 text-sm'
          >
            {defaultLabel !== undefined && (
              <NotificationChannelPickerItem value='default'>
                Default <span className='text-fg-secondary'>({defaultLabel})</span>
              </NotificationChannelPickerItem>
            )}
            <NotificationChannelPickerItem value='none'>No channel</NotificationChannelPickerItem>
            {connections.map((connection) => (
              <NotificationChannelPickerGroup
                key={connection.connectionId}
                connection={connection}
                options={optionsOf(connection.connectionId)}
                showsName={connections.length > 1}
                failure={failuresByConnectionId[connection.connectionId]}
                loginTool={loginTools.find(
                  ({definition}) => definition.service === connection.service
                )}
                onReload={reload}
              />
            ))}
          </RadioGroup>
        </>
      )}
    </div>
  )
}

export default NotificationChannelPicker
