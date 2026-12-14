import {useCallback, useEffect, useState} from 'react'
import fetchSlackChannels, {type SlackChannel} from '../utils/fetchSlackChannels'

const useSlackChannels = (
  slackAuth: {botAccessToken: string | null | undefined; slackUserId: string} | null | undefined
) => {
  const [channels, setChannels] = useState<SlackChannel[]>([])
  const [fetchCount, setFetchCount] = useState(0)
  const refetch = useCallback(() => setFetchCount((count) => count + 1), [])
  useEffect(() => {
    if (!slackAuth || !slackAuth.botAccessToken) return
    let isMounted = true
    const getChannels = async () => {
      const {botAccessToken, slackUserId} = slackAuth
      const availableChannels = await fetchSlackChannels(botAccessToken!)
      if (!isMounted || typeof availableChannels === 'string') return
      setChannels([{id: slackUserId, name: '@Parabol'}, ...availableChannels])
    }
    getChannels().catch(() => {
      /*ignore*/
    })
    return () => {
      isMounted = false
    }
  }, [slackAuth, fetchCount])
  return {channels, refetch}
}

export default useSlackChannels
