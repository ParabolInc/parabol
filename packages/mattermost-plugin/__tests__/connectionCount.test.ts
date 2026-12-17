import rootReducer, {
  disconnectFromParabol,
  loadPluginConfig,
  type PluginConfig,
  parabolDisconnected
} from '../reducers'

const oauthConfig = (connected: boolean): PluginConfig => ({
  parabolUrl: 'https://parabol.example.com',
  authMode: 'oauth',
  connected
})

const configLoaded = (connected: boolean) =>
  loadPluginConfig.fulfilled(oauthConfig(connected), 'request1', undefined)

test('reconnecting after Parabol disconnected the user changes the connection count', () => {
  const connectedState = rootReducer(undefined, configLoaded(true))
  expect(connectedState.connectionCount).toBe(0)

  const disconnectedState = rootReducer(connectedState, parabolDisconnected())
  const reconnectedState = rootReducer(disconnectedState, configLoaded(true))
  expect(reconnectedState.connectionCount).toBe(1)
})

test('reloading the config while connected keeps the connection count', () => {
  const connectedState = rootReducer(undefined, configLoaded(true))
  expect(rootReducer(connectedState, configLoaded(true)).connectionCount).toBe(0)
})

test('a cancelled sign-in keeps the connection count', () => {
  const disconnectedState = rootReducer(undefined, configLoaded(false))
  expect(rootReducer(disconnectedState, configLoaded(false)).connectionCount).toBe(0)
})

test('disconnecting signs the user out and a later sign-in gets a fresh environment', () => {
  const connectedState = rootReducer(undefined, configLoaded(true))
  const disconnectedState = rootReducer(
    connectedState,
    disconnectFromParabol.fulfilled(undefined, 'request2', undefined)
  )
  expect(disconnectedState.pluginConfig?.connected).toBe(false)
  expect(rootReducer(disconnectedState, configLoaded(true)).connectionCount).toBe(1)
})

test('a failed disconnect keeps the user signed in', () => {
  const connectedState = rootReducer(undefined, configLoaded(true))
  const failedState = rootReducer(
    connectedState,
    disconnectFromParabol.rejected(new Error('offline'), 'request2', undefined)
  )
  expect(failedState.pluginConfig?.connected).toBe(true)
})
