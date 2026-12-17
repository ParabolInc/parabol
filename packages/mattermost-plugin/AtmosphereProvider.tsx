import type {ReactNode} from 'react'
import {useSelector} from 'react-redux'
import {RelayEnvironmentProvider} from 'react-relay'
import type {GetEnvironment} from './Atmosphere'
import {getConnectionCount} from './selectors'

type Props = {
  getEnvironment: GetEnvironment
  children: ReactNode
}

export default function AtmosphereProvider({getEnvironment, children}: Props) {
  const connectionCount = useSelector(getConnectionCount)
  return (
    <RelayEnvironmentProvider environment={getEnvironment(connectionCount)}>
      {children}
    </RelayEnvironmentProvider>
  )
}
