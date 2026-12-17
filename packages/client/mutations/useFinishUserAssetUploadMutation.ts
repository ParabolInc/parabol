import graphql from 'babel-plugin-relay/macro'
import {useMutation} from 'react-relay'
import type {useFinishUserAssetUploadMutation as TFinishUserAssetUploadMutation} from '../__generated__/useFinishUserAssetUploadMutation.graphql'

const mutation = graphql`
  mutation useFinishUserAssetUploadMutation($token: String!) {
    finishUserAssetUpload(token: $token) {
      url
    }
  }
`

const useFinishUserAssetUploadMutation = () => useMutation<TFinishUserAssetUploadMutation>(mutation)

export default useFinishUserAssetUploadMutation
