import rootReducer, {loadPluginConfig, type PluginConfig, parabolDisconnected} from '../reducers'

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
