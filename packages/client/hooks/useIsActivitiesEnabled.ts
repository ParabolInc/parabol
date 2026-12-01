import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useIsActivitiesEnabled_viewer$key} from '../__generated__/useIsActivitiesEnabled_viewer.graphql'
import getIsActivitiesEnabled from '../modules/activities/getIsActivitiesEnabled'

const useIsActivitiesEnabled = (
  viewerRef: useIsActivitiesEnabled_viewer$key | null | undefined
) => {
  const viewer = useFragment(
    graphql`
      fragment useIsActivitiesEnabled_viewer on User {
        organizations {
          id
          isActivitiesEnabled: featureFlag(featureName: "Activities")
        }
      }
    `,
    viewerRef
  )
  return getIsActivitiesEnabled(viewer?.organizations)
}

export default useIsActivitiesEnabled
