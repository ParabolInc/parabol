import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TimelineSuggestedAction_viewer$key} from '../__generated__/TimelineSuggestedAction_viewer.graphql'
import DelayUnmount from './DelayUnmount'
import SuggestedActionCreateNewTeam from './SuggestedActionCreateNewTeam'
import SuggestedActionInviteYourTeam from './SuggestedActionInviteYourTeam'
import SuggestedActionTryActionMeeting from './SuggestedActionTryActionMeeting'
import SuggestedActionTryRetroMeeting from './SuggestedActionTryRetroMeeting'
import SuggestedActionTryTheDemo from './SuggestedActionTryTheDemo'

interface Props {
  viewer: TimelineSuggestedAction_viewer$key
}

function TimelineSuggestedAction(props: Props) {
  const {viewer: viewerRef} = props
  const viewer = useFragment(
    graphql`
      fragment TimelineSuggestedAction_viewer on User {
        suggestedActions {
          ...TimelineSuggestedAction_suggestedAction @relay(mask: false)
        }
      }
    `,
    viewerRef
  )
  const {suggestedActions} = viewer
  const suggestedAction = suggestedActions?.[0]
  const renderAction = () => {
    if (!suggestedAction) return null
    const {
      SuggestedActionInviteYourTeam_suggestedAction: inviteYourTeam,
      SuggestedActionTryTheDemo_suggestedAction: tryTheDemo,
      SuggestedActionTryRetroMeeting_suggestedAction: tryRetroMeeting,
      SuggestedActionTryActionMeeting_suggestedAction: tryActionMeeting,
      SuggestedActionCreateNewTeam_suggestedAction: createNewTeam
    } = suggestedAction
    if (inviteYourTeam) return <SuggestedActionInviteYourTeam suggestedAction={inviteYourTeam} />
    if (tryTheDemo) return <SuggestedActionTryTheDemo suggestedAction={tryTheDemo} />
    if (tryRetroMeeting) return <SuggestedActionTryRetroMeeting suggestedAction={tryRetroMeeting} />
    if (tryActionMeeting)
      return <SuggestedActionTryActionMeeting suggestedAction={tryActionMeeting} />
    if (createNewTeam) return <SuggestedActionCreateNewTeam suggestedAction={createNewTeam} />
    return null
  }
  return (
    <div className='pb-4'>
      <DelayUnmount unmountAfter={500}>{renderAction()}</DelayUnmount>
    </div>
  )
}

// broken out so mutations can request all of these at once
graphql`
  fragment TimelineSuggestedAction_suggestedAction on SuggestedAction {
    __typename
    ...SuggestedActionInviteYourTeam_suggestedAction @alias
    ...SuggestedActionTryTheDemo_suggestedAction @alias
    ...SuggestedActionTryRetroMeeting_suggestedAction @alias
    ...SuggestedActionTryActionMeeting_suggestedAction @alias
    ...SuggestedActionCreateNewTeam_suggestedAction @alias
  }
`

export default TimelineSuggestedAction
