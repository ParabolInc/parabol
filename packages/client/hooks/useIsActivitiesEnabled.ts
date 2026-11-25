import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {useFragment} from 'react-relay'
import type {useIsActivitiesEnabled_viewer$key} from '../__generated__/useIsActivitiesEnabled_viewer.graphql'
import getIsActivitiesEnabled from '../modules/activities/getIsActivitiesEnabled'
import useLocalStorageState from './useLocalStorageState'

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
  // The dashboard draws before its viewer loads, so until then this is the last answer on this device
  const [lastAnswer, setLastAnswer] = useLocalStorageState('isActivitiesEnabled', false)
  const isActivitiesEnabled = viewer ? getIsActivitiesEnabled(viewer.organizations) : lastAnswer
  useEffect(() => {
    if (viewer) setLastAnswer(isActivitiesEnabled)
  }, [viewer, isActivitiesEnabled, setLastAnswer])
  return isActivitiesEnabled
}

export default useIsActivitiesEnabled
