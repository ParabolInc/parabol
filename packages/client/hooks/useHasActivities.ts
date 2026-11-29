import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useHasActivities_viewer$key} from '../__generated__/useHasActivities_viewer.graphql'

const useHasActivities = (viewerRef: useHasActivities_viewer$key | null | undefined) => {
  const viewer = useFragment(
    graphql`
      fragment useHasActivities_viewer on User {
        organizations {
          id
          hasActivities: featureFlag(featureName: "Activities")
        }
      }
    `,
    viewerRef
  )
  return !!viewer?.organizations.some((organization) => organization.hasActivities)
}

export default useHasActivities
