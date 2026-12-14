import type Atmosphere from '../Atmosphere'
import type {MenuMutationProps} from '../hooks/useMutationProps'
import AddIntegrationMutation from '../mutations/AddIntegrationMutation'
import getOAuthPopupFeatures from './getOAuthPopupFeatures'
import SlackManager from './SlackManager'

class SlackClientManager extends SlackManager {
  fetch = window.fetch.bind(window)
  static openOAuth(
    atmosphere: Atmosphere,
    providerId: string,
    clientId: string,
    teamId: string | null,
    mutationProps: MenuMutationProps
  ) {
    const {submitting, onError, onCompleted, submitMutation} = mutationProps
    const hash = Math.random().toString(36).substring(5)
    const providerState = btoa(
      JSON.stringify({
        hash,
        origin: window.location.origin,
        service: 'slack'
      })
    )
    const redirect = window.__ACTION__.oauth2Redirect
    const uri = `https://slack.com/oauth/v2/authorize?client_id=${clientId}&scope=${SlackClientManager.SCOPE}&state=${providerState}&redirect_uri=${redirect}`
    const popup = window.open(
      uri,
      'OAuth',
      getOAuthPopupFeatures({width: 500, height: 600, top: 56})
    )
    const handler = (event: MessageEvent) => {
      if (typeof event.data !== 'object' || event.origin !== window.location.origin || submitting) {
        return
      }
      const {code, state} = event.data
      if (state !== providerState || typeof code !== 'string') return
      submitMutation()
      AddIntegrationMutation(
        atmosphere,
        {providerId, oauthCodeOrPat: code, teamId},
        {onError, onCompleted}
      )
      popup && popup.close()
      window.removeEventListener('message', handler)
    }
    window.addEventListener('message', handler)
  }
}

export default SlackClientManager
