import type {GlobalState} from '@mattermost/types/store'
import type {AnyAction, ThunkDispatch} from '@reduxjs/toolkit'
import {useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import openParabolSignIn, {type ParabolSignInResult} from '../../openParabolSignIn'
import {loadPluginConfig} from '../../reducers'
import {getPluginServerRoute} from '../../selectors'

const errorMessages: Partial<Record<ParabolSignInResult, string>> = {
  failed: 'Parabol didn’t connect. Please try again.',
  blocked: 'Your browser blocked the Parabol sign-in window. Allow pop-ups for this site and retry.'
}

const ConnectToParabol = () => {
  const dispatch = useDispatch<ThunkDispatch<GlobalState, unknown, AnyAction>>()
  const pluginServerRoute = useSelector(getPluginServerRoute)
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string>()

  const connect = async () => {
    setError(undefined)
    setIsConnecting(true)
    const result = await openParabolSignIn(`${pluginServerRoute}/oauth/start`)
    if (result === 'connected' || result === 'cancelled') {
      await dispatch(loadPluginConfig())
    }
    setError(errorMessages[result])
    setIsConnecting(false)
  }

  return (
    <div>
      <p className='py-4'>
        Connect your Mattermost account to Parabol to start activities and link your Parabol teams
        to channels.
      </p>
      <button className='btn btn-primary' disabled={isConnecting} onClick={connect}>
        Connect to Parabol
      </button>
      {error && <p className='error-text pt-4'>{error}</p>}
    </div>
  )
}

export default ConnectToParabol
