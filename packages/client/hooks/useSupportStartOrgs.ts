import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {useSupportStartOrgs_viewer$key} from '../__generated__/useSupportStartOrgs_viewer.graphql'
import isSupportChatOn from '../modules/notifications/support/isSupportChatOn'

export interface SupportStartOrg {
  id: string
  name: string
}

const useSupportStartOrgs = (
  viewerRef: useSupportStartOrgs_viewer$key | null | undefined
): SupportStartOrg[] => {
  const viewer = useFragment(
    graphql`
      fragment useSupportStartOrgs_viewer on User {
        organizations {
          id
          name
          isSupportRolloutEnabled: featureFlag(featureName: "SupportRollout")
        }
      }
    `,
    viewerRef
  )
  const organizations = viewer?.organizations
  const isChatOn = isSupportChatOn()
  return useMemo(
    () =>
      isChatOn && organizations
        ? organizations
            .filter(({isSupportRolloutEnabled}) => isSupportRolloutEnabled)
            .map(({id, name}) => ({id, name}))
            .sort((org, otherOrg) => org.name.localeCompare(otherOrg.name))
        : [],
    [isChatOn, organizations]
  )
}

export default useSupportStartOrgs
