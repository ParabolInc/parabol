import type {CreateOAuth1AuthorizeUrlMutation as TCreateOAuth1AuthorizeUrlMutation} from '~/__generated__/CreateOAuth1AuthorizeUrlMutation.graphql'
import type Atmosphere from '../../Atmosphere'
import type {MenuMutationProps} from '../../hooks/useMutationProps'
import AddTeamMemberIntegrationAuthMutation from '../../mutations/AddTeamMemberIntegrationAuthMutation'
import CreateOAuth1AuthorizeUrlMutation from '../../mutations/CreateOAuth1AuthorizeUrlMutation'
import {toSafeHref} from '../../shared/embed/normalizeEmbedUrl'
import getOAuthPopupFeatures from '../../utils/getOAuthPopupFeatures'
import {ERROR_POPUP_BLOCKED} from '../../utils/oauthPopupError'

class JiraServerClientManager {
  static SCOPES = 'read_api'
  static openOAuth(
    atmosphere: Atmosphere,
    providerId: string,
    teamId: string,
    mutationProps: MenuMutationProps
  ) {
    const {submitting, onError, onCompleted, submitMutation} = mutationProps

    // Open synchronously because of Safari
    const popup = window.open(
      '',
      'OAuth',
      getOAuthPopupFeatures({width: 500, height: 750, top: 56})
    )
    if (!popup) {
      onError({message: ERROR_POPUP_BLOCKED})
      return
    }

    const onUrlCompleted = (result: TCreateOAuth1AuthorizeUrlMutation['response']) => {
      if (popup) {
        const url = toSafeHref(result.createOAuth1AuthorizeUrl.url)
        if (!url) {
          onError(new Error('Unable to start the Jira Server authorization'))
          popup.close()
          return
        }
        popup.location.href = url
      }
    }

    const onUrlError = (error: Error) => {
      onError(error)
      popup?.close()
    }

    CreateOAuth1AuthorizeUrlMutation(
      atmosphere,
      {providerId, teamId},
      {onCompleted: onUrlCompleted, onError: onUrlError}
    )

    const handler = (event: MessageEvent) => {
      if (typeof event.data !== 'object' || event.origin !== window.location.origin || submitting) {
        return
      }
      const {oauthToken, oauthVerifier} = event.data
      submitMutation()
      AddTeamMemberIntegrationAuthMutation(
        atmosphere,
        {providerId, oauthCodeOrPat: oauthToken, oauthVerifier, teamId},
        {onError, onCompleted}
      )
      popup && popup.close()
      window.removeEventListener('message', handler)
    }
    window.addEventListener('message', handler)
  }
}

export default JiraServerClientManager
