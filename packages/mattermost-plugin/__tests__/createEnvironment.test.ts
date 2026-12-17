import type {GlobalState} from '@mattermost/types/store'
import {configureStore} from '@reduxjs/toolkit'
import {createEnvironment} from '../Atmosphere'

const reduxStore = configureStore({
  reducer: (state: GlobalState | undefined) => state ?? ({} as GlobalState)
})

test('a reconnected user gets a fresh Relay environment', () => {
  const getEnvironment = createEnvironment('/plugins/co.parabol.action', reduxStore)
  const firstEnvironment = getEnvironment(0)
  expect(getEnvironment(0)).toBe(firstEnvironment)

  const reconnectedEnvironment = getEnvironment(1)
  expect(reconnectedEnvironment).not.toBe(firstEnvironment)
  expect(getEnvironment(1)).toBe(reconnectedEnvironment)
})
