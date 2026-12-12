import type Atmosphere from '../Atmosphere'
import type {MenuMutationProps} from '../hooks/useMutationProps'
import AddSlackAuthMutation from '../mutations/AddSlackAuthMutation'
import getOAuthPopupFeatures from './getOAuthPopupFeatures'
import SlackManager from './SlackManager'

class SlackClientManager extends SlackManager {
  fetch = window.fetch.bind(window)
  static isAvailable = typeof window !== 'undefined' && !!window.__ACTION__.slack
  /** Opens Slack's consent popup and hands over the code it returns */
  static authorize(onCode: (code: string) => void) {
    const hash = Math.random().toString(36).substring(5)
    const providerState = btoa(
      JSON.stringify({
        hash,
        origin: window.location.origin,
        service: 'slack'
      })
    )
    const redirect = window.__ACTION__.oauth2Redirect
    const uri = `https://slack.com/oauth/v2/authorize?client_id=${window.__ACTION__.slack}&scope=${SlackClientManager.SCOPE}&state=${providerState}&redirect_uri=${redirect}`
    const popup = window.open(
      uri,
      'OAuth',
      getOAuthPopupFeatures({width: 500, height: 600, top: 56})
    )
    const handler = (event: MessageEvent) => {
      if (typeof event.data !== 'object' || event.origin !== window.location.origin) return
      const {code, state} = event.data
      if (state !== providerState || typeof code !== 'string') return
      onCode(code)
      popup && popup.close()
      window.removeEventListener('message', handler)
    }
    window.addEventListener('message', handler)
  }
  static openOAuth(atmosphere: Atmosphere, teamId: string, mutationProps: MenuMutationProps) {
    const {submitting, onError, onCompleted, submitMutation} = mutationProps
    SlackClientManager.authorize((code) => {
      if (submitting) return
      submitMutation()
      AddSlackAuthMutation(atmosphere, {code, teamId}, {onError, onCompleted})
    })
  }
}

export default SlackClientManager
