import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useIsNewActivityEnabled_viewer$key} from '../__generated__/useIsNewActivityEnabled_viewer.graphql'
import getIsNewActivityEnabled from '../modules/newActivity/getIsNewActivityEnabled'
import useRememberedFlag from './useRememberedFlag'

const useIsNewActivityEnabled = (
  viewerRef: useIsNewActivityEnabled_viewer$key | null | undefined
) => {
  const viewer = useFragment(
    graphql`
      fragment useIsNewActivityEnabled_viewer on User {
        organizations {
          id
          isNewActivityEnabled: featureFlag(featureName: "newActivity")
        }
      }
    `,
    viewerRef
  )
  return useRememberedFlag(
    'isNewActivityEnabled',
    viewer ? getIsNewActivityEnabled(viewer.organizations) : null
  )
}

export default useIsNewActivityEnabled
