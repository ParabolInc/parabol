import graphql from 'babel-plugin-relay/macro'
import {useMutation} from 'react-relay'
import type {useCreateUserAssetUploadMutation as TCreateUserAssetUploadMutation} from '../__generated__/useCreateUserAssetUploadMutation.graphql'

const mutation = graphql`
  mutation useCreateUserAssetUploadMutation(
    $pageId: ID!
    $name: String!
    $contentType: String!
    $size: Int!
  ) {
    createUserAssetUpload(pageId: $pageId, name: $name, contentType: $contentType, size: $size) {
      url
      headers {
        name
        value
      }
      token
    }
  }
`

const useCreateUserAssetUploadMutation = () => useMutation<TCreateUserAssetUploadMutation>(mutation)

export default useCreateUserAssetUploadMutation
