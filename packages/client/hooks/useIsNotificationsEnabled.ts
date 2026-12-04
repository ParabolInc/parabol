import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {useIsNotificationsEnabled_viewer$key} from '../__generated__/useIsNotificationsEnabled_viewer.graphql'
import getIsNotificationsEnabled from '../modules/notifications/getIsNotificationsEnabled'
import useRememberedFlag from './useRememberedFlag'

const useIsNotificationsEnabled = (
  viewerRef: useIsNotificationsEnabled_viewer$key | null | undefined
) => {
  const viewer = useFragment(
    graphql`
      fragment useIsNotificationsEnabled_viewer on User {
        organizations {
          id
          isNotificationsEnabled: featureFlag(featureName: "Notifications")
        }
      }
    `,
    viewerRef
  )
  return useRememberedFlag(
    'isNotificationsEnabled',
    viewer ? getIsNotificationsEnabled(viewer.organizations) : null
  )
}

export default useIsNotificationsEnabled
