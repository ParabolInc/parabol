import type {PayloadError} from 'relay-runtime'
import type {AddIntegrationProviderMutation as TAddIntegrationProviderMutation} from '../../../../__generated__/AddIntegrationProviderMutation.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import AddIntegrationMutation from '../../../../mutations/AddIntegrationMutation'
import AddIntegrationProviderMutation from '../../../../mutations/AddIntegrationProviderMutation'
import UpdateIntegrationProviderMutation from '../../../../mutations/UpdateIntegrationProviderMutation'
import type {NotifierService} from '../../../../shared/integrations/IntegrationMeta'
import getMutationError from '../../../../utils/relay/getMutationError'

interface WebhookChange {
  webhookUrl: string
  /** The team a new webhook posts for */
  teamId: string
  /** The webhook to change; null to add one */
  providerId: string | null
}

/** Adds a team's webhook and turns it on for the viewer, or changes where one posts */
const useSaveWebhook = (service: NotifierService) => {
  const atmosphere = useAtmosphere()
  const {submitting, submitMutation, onError, onCompleted, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const saveWebhook = ({webhookUrl, teamId, providerId}: WebhookChange, onSaved: () => void) => {
    if (submitting) return
    submitMutation()
    const completeSave = (res: unknown, errors?: readonly PayloadError[] | null) => {
      onCompleted(res, errors)
      if (!getMutationError(res, errors)) onSaved()
    }
    if (providerId) {
      UpdateIntegrationProviderMutation(
        atmosphere,
        {provider: {id: providerId, webhookProviderMetadataInput: {webhookUrl}}},
        {onError, onCompleted: completeSave}
      )
      return
    }
    const turnOnWebhook = (
      res: TAddIntegrationProviderMutation['response'],
      errors?: readonly PayloadError[] | null
    ) => {
      const provider =
        res.addIntegrationProvider.AddIntegrationProviderMutation_organization?.provider
      if (!provider) return onCompleted(res, errors)
      AddIntegrationMutation(
        atmosphere,
        {providerId: provider.id, teamId},
        {onError, onCompleted: completeSave}
      )
    }
    AddIntegrationProviderMutation(
      atmosphere,
      {
        input: {
          scope: 'team',
          service,
          teamId,
          authStrategy: 'webhook',
          webhookProviderMetadataInput: {webhookUrl}
        }
      },
      {onError, onCompleted: turnOnWebhook}
    )
  }
  return [saveWebhook, submitting, error?.message] as const
}

export default useSaveWebhook
