import type {GlobalState} from '@mattermost/types/store'
import type {AnyAction, ThunkDispatch} from '@reduxjs/toolkit'
import {useState} from 'react'
import {useDispatch} from 'react-redux'
import {disconnectFromParabol} from '../../reducers'

const DisconnectFromParabol = () => {
  const dispatch = useDispatch<ThunkDispatch<GlobalState, unknown, AnyAction>>()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const [error, setError] = useState<string>()

  const disconnect = async () => {
    setError(undefined)
    setIsDisconnecting(true)
    try {
      await dispatch(disconnectFromParabol()).unwrap()
    } catch {
      setError('Parabol didn’t disconnect. Please try again.')
      setIsDisconnecting(false)
    }
  }

  return (
    <div className='mx-[8px] flex shrink-0 flex-col items-start border-[rgba(var(--center-channel-color-rgb),0.16)] border-t pt-2'>
      <button className='btn btn-tertiary btn-sm' disabled={isDisconnecting} onClick={disconnect}>
        Disconnect from Parabol
      </button>
      {error && <p className='error-text pt-2'>{error}</p>}
    </div>
  )
}

export default DisconnectFromParabol
