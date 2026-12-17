import type {GlobalState} from '@mattermost/types/store'
import * as Tooltip from '@radix-ui/react-tooltip'
import type {AnyAction, Store} from '@reduxjs/toolkit'
import {generateHTML, generateJSON} from '@tiptap/core'
import {TipTapProvider} from '../client/components/TipTapProvider'
import {serverTipTapExtensions} from '../client/shared/tiptap/serverTipTapExtensions'
import {createEnvironment} from './Atmosphere'
import AtmosphereProvider from './AtmosphereProvider'
import AutoLogin from './components/AutoLogin'
import ModalRoot from './components/ModalRoot'
import SidePanelRoot from './components/Sidepanel'
import PanelTitle from './components/Sidepanel/PanelTitle'
import manifest from './manifest'
import rootReducer, {
  connect,
  openConfigureNotificationsModal,
  openCreateTaskModal,
  openInviteToMeetingModal,
  openInviteToTeamModal,
  openPushPostAsReflection,
  openStartActivityModal
} from './reducers'
import {getAssetsUrl, getConnectionCount, getPluginServerRoute, isAuthorized} from './selectors'
import type {ContextArgs, PluginRegistry} from './types/mattermost-webapp'
import './index.css'
import commands from './plugin-commands.json'

export const init = async (registry: PluginRegistry, store: Store<GlobalState, AnyAction>) => {
  const serverUrl = getPluginServerRoute(store.getState())
  const getEnvironment = createEnvironment(serverUrl, store)
  const getCurrentEnvironment = () => getEnvironment(getConnectionCount(store.getState()))

  registry.registerReducer(rootReducer)
  registry.registerRootComponent(() => (
    <AtmosphereProvider getEnvironment={getEnvironment}>
      <AutoLogin />
    </AtmosphereProvider>
  ))
  registry.registerRootComponent(() => (
    <AtmosphereProvider getEnvironment={getEnvironment}>
      <Tooltip.Provider>
        <TipTapProvider
          generateHTML={generateHTML}
          generateJSON={generateJSON}
          extensions={serverTipTapExtensions}
        >
          <ModalRoot />
        </TipTapProvider>
      </Tooltip.Provider>
    </AtmosphereProvider>
  ))
  const {toggleRHSPlugin, showRHSPlugin} = registry.registerRightHandSidebarComponent(
    () => (
      <AtmosphereProvider getEnvironment={getEnvironment}>
        <SidePanelRoot />
      </AtmosphereProvider>
    ),
    <AtmosphereProvider getEnvironment={getEnvironment}>
      <PanelTitle />
    </AtmosphereProvider>
  )
  registry.registerChannelHeaderButtonAction(
    <img src={`${getAssetsUrl(store.getState())}/parabol.png`} />,
    () => store.dispatch(toggleRHSPlugin),
    'Open Parabol Panel'
  )

  registry.registerSlashCommandWillBePostedHook(async (message: string, args: ContextArgs) => {
    const [command, subcommand] = message.split(/\s+/)
    if (command === '/parabol') {
      if (!isAuthorized(store.getState())) {
        const loggedIn = await getCurrentEnvironment().login()
        if (loggedIn) {
          return {}
        }
        store.dispatch(showRHSPlugin)
        return {
          error: {
            message: 'You are not logged in to Parabol. Please log in to Parabol and retry.'
          }
        }
      }
      if (subcommand === 'connect') {
        store.dispatch(connect({commands}) as any)
        getCurrentEnvironment().login()
        return {}
      }
    }
    return {message, args}
  })

  registry.registerWebSocketEventHandler(`custom_${manifest.id}_start`, () => {
    store.dispatch(openStartActivityModal())
  })

  registry.registerWebSocketEventHandler(`custom_${manifest.id}_task`, () => {
    store.dispatch(openCreateTaskModal())
  })

  registry.registerWebSocketEventHandler(`custom_${manifest.id}_invite`, () => {
    store.dispatch(openInviteToTeamModal())
  })

  registry.registerWebSocketEventHandler(`custom_${manifest.id}_share`, () => {
    store.dispatch(openInviteToMeetingModal())
  })

  registry.registerWebSocketEventHandler(`custom_${manifest.id}_notifications`, () => {
    store.dispatch(openConfigureNotificationsModal(''))
  })

  store.dispatch(connect({commands}) as any)

  registry.registerPostDropdownMenuAction(
    <div>
      <span className='MenuItem__icon'>
        <img src={`${getAssetsUrl(store.getState())}/parabol.png`} />
      </span>
      Push reflection to Parabol
    </div>,
    (postId: string) => store.dispatch(openPushPostAsReflection(postId))
  )

  console.log(`${manifest.id} Initialized plugin`)
}
