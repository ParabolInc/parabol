import {act, type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import type {Environment} from 'relay-runtime'

const renderInEnvironment = async (environment: Environment, element: ReactNode) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>{element}</RelayEnvironmentProvider>
    )
  )
  return async () => {
    await act(async () => root.unmount())
    container.remove()
  }
}

export default renderInEnvironment
