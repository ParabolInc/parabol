import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {ToggleFavoriteTemplateMutation as TToggleFavoriteTemplateMutation} from '../__generated__/ToggleFavoriteTemplateMutation.graphql'
import type {StandardMutation} from '../types/relayMutations'

graphql`
  fragment ToggleFavoriteTemplateMutation_viewer on ToggleFavoriteTemplatePayload {
    user {
      id
      ...ActivityCardFavorite_user
    }
  }
`

const mutation = graphql`
  mutation ToggleFavoriteTemplateMutation($templateId: ID!) {
    toggleFavoriteTemplate(templateId: $templateId) {
      ...ToggleFavoriteTemplateMutation_viewer @relay(mask: false)
    }
  }
`

const ToggleFavoriteTemplateMutation: StandardMutation<TToggleFavoriteTemplateMutation> = (
  atmosphere,
  variables,
  {onError, onCompleted}
) => {
  return commitMutation<TToggleFavoriteTemplateMutation>(atmosphere, {
    mutation,
    variables,
    optimisticUpdater: (store) => {
      const {templateId} = variables
      const viewer = store.getRoot().getLinkedRecord('viewer')
      const template = store.get(templateId)
      const favoriteTemplates = viewer?.getLinkedRecords('favoriteTemplates')
      if (!viewer || !template || !favoriteTemplates) return
      const isFavorite = favoriteTemplates.some((favorite) => favorite?.getDataID() === templateId)
      viewer.setLinkedRecords(
        isFavorite
          ? favoriteTemplates.filter((favorite) => favorite?.getDataID() !== templateId)
          : [...favoriteTemplates, template],
        'favoriteTemplates'
      )
    },
    onCompleted,
    onError
  })
}

export default ToggleFavoriteTemplateMutation
