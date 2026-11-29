import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useHasOrgFeatureFlag_viewer$key} from '../__generated__/useHasOrgFeatureFlag_viewer.graphql'

const useHasOrgFeatureFlag = (viewerRef: useHasOrgFeatureFlag_viewer$key | null | undefined) => {
  const viewer = useFragment(
    graphql`
      fragment useHasOrgFeatureFlag_viewer on User
      @argumentDefinitions(featureName: {type: "String!"}) {
        organizations {
          id
          hasFeatureFlag: featureFlag(featureName: $featureName)
        }
      }
    `,
    viewerRef
  )
  return !!viewer?.organizations.some((organization) => organization.hasFeatureFlag)
}

export default useHasOrgFeatureFlag
