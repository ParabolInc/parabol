import useAddSlackAuthMutation from '../mutations/useAddSlackAuthMutation'
import SlackClientManager from '../utils/SlackClientManager'

/** Connects a Slack workspace to post a team's meetings in the channel picked in Slack, or, with no team, renews one already connected without moving any channel */
const useConnectSlack = () => {
  const [addSlackAuth, submitting] = useAddSlackAuthMutation()
  const connectSlack = (teamId: string | null, onSuccess?: () => void) => {
    SlackClientManager.authorize((code) => {
      addSlackAuth({variables: {code, teamId}}, {onSuccess})
    })
  }
  return [connectSlack, submitting] as const
}

export default useConnectSlack
