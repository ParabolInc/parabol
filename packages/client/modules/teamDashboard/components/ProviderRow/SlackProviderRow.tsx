import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SlackProviderRow_viewer$key} from '../../../../__generated__/SlackProviderRow_viewer.graphql'
import SlackConfigMenu from '../../../../components/SlackConfigMenu'
import SlackProviderLogo from '../../../../components/SlackProviderLogo'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps, {type MenuMutationProps} from '../../../../hooks/useMutationProps'
import {Providers} from '../../../../types/constEnums'
import SlackClientManager from '../../../../utils/SlackClientManager'
import NotificationSettingsLink from './NotificationSettingsLink'
import ProviderRow from './ProviderRow'

interface Props {
  teamId: string
  viewer: SlackProviderRow_viewer$key
}

const SlackProviderRow = (props: Props) => {
  const {viewer: viewerRef, teamId} = props
  const viewer = useFragment(
    graphql`
      fragment SlackProviderRow_viewer on User {
        ...SlackProviderRowViewer @relay(mask: false)
      }
    `,
    viewerRef
  )
  const atmosphere = useAtmosphere()
  const {submitting, submitMutation, onError, onCompleted} = useMutationProps()
  const mutationProps = {
    submitting,
    submitMutation,
    onError,
    onCompleted
  } as MenuMutationProps
  const {teamMember} = viewer
  const {integrations} = teamMember!
  const {slack} = integrations
  const isActive = slack?.isActive
  const openOAuth = () => {
    SlackClientManager.openOAuth(atmosphere, teamId, mutationProps)
  }

  if (!SlackClientManager.isAvailable) return null

  return (
    <ProviderRow
      connected={!!isActive}
      onConnectClick={openOAuth}
      submitting={submitting}
      configMenu={<SlackConfigMenu mutationProps={mutationProps} teamId={teamId} />}
      providerName={Providers.SLACK_NAME}
      providerDescription={Providers.SLACK_DESC}
      providerLogo={<SlackProviderLogo />}
    >
      {isActive && (
        <div className='border-hairline border-t p-4'>
          <NotificationSettingsLink />
        </div>
      )}
    </ProviderRow>
  )
}

graphql`
  fragment SlackProviderRowViewer on User {
    teamMember(teamId: $teamId) {
      integrations {
        slack {
          isActive
          slackTeamName
          slackUserName
        }
      }
    }
  }
`

export default SlackProviderRow
