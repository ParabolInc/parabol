import type {GlobalState} from '@mattermost/types/store'
import type {AnyAction, ThunkDispatch} from '@reduxjs/toolkit'
import {useEffect} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import useAtmosphere from '../hooks/useAtmosphere'
import {loadPluginConfig} from '../reducers'
import {getPluginConfig, isAuthorized} from '../selectors'

const AutoLogin = () => {
  const atmosphere = useAtmosphere()
  const dispatch = useDispatch<ThunkDispatch<GlobalState, unknown, AnyAction>>()
  const authMode = useSelector(getPluginConfig)?.authMode
  const loggedIn = useSelector(isAuthorized)

  useEffect(() => {
    dispatch(loadPluginConfig())
  }, [dispatch])

  useEffect(() => {
    if (authMode === 'sharedSecret' && !loggedIn) {
      atmosphere.login()
    }
  }, [atmosphere, authMode, loggedIn])

  return null
}

export default AutoLogin
