import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MattermostProvider_organization$key} from '../../../../__generated__/MattermostProvider_organization.graphql'
import ProviderActions from '../../../../components/ProviderActions'
import ProviderLogo from '../../../../components/ProviderLogo'
import RowInfoCopy from '../../../../components/Row/RowInfoCopy'
import useBreakpoint from '../../../../hooks/useBreakpoint'
import {getClientIntegration} from '../../../../integrations/platform/registry'
import {Breakpoint} from '../../../../types/constEnums'
import {Add as AddIcon} from '../../../../ui/icons'
import MattermostProviderRow from './MattermostProviderRow'
import MattermostServerDialog from './MattermostServerDialog'
import ProviderRowActionButton from './ProviderRowActionButton'

graphql`
  fragment MattermostProvider_orgIntegrationProviders on OrgIntegrationProviders {
    mattermost {
      id
      serverBaseUrl
      ...MattermostProviderRow_integrationProvider
    }
  }
`

interface Props {
  organizationRef: MattermostProvider_organization$key
  linkedServerUrl: string | null
}

const MattermostProvider = (props: Props) => {
  const {organizationRef, linkedServerUrl} = props
  const organization = useFragment(
    graphql`
      fragment MattermostProvider_organization on Organization {
        orgId: id
        name
        viewerOrganizationUser {
          id
          role
        }
        integrationProviders {
          id
          ...MattermostProvider_orgIntegrationProviders @relay(mask: false)
        }
      }
    `,
    organizationRef
  )
  const {orgId, name: orgName, viewerOrganizationUser, integrationProviders} = organization
  const {mattermost} = integrationProviders
  const isOrgAdmin = viewerOrganizationUser?.role === 'ORG_ADMIN'
  const pinnedServerUrl = mattermost?.serverBaseUrl ?? null
  const isLinkedServerNew = !!linkedServerUrl && linkedServerUrl !== pinnedServerUrl
  const [isEditing, setIsEditing] = useState(false)
  const navigate = useNavigate()
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const openEditor = () => setIsEditing(true)
  const closeEditor = () => {
    setIsEditing(false)
    if (linkedServerUrl) {
      navigate({to: '.', search: (prev) => ({...prev, mattermostServer: undefined}), replace: true})
    }
  }

  return (
    <div className='my-4 flex flex-col rounded-sm bg-surface-card shadow-[var(--shadow-card)]'>
      <div className='flex flex-center items-center p-4'>
        <ProviderLogo logo={getClientIntegration('mattermost').logo} />
        <div className='flex flex-col px-4'>
          <div className='font-semibold text-fg-primary'>Mattermost</div>
          <RowInfoCopy>
            Let your teams link Mattermost channels with the Parabol plugin.
          </RowInfoCopy>
        </div>
        {isOrgAdmin && !mattermost && (
          <ProviderActions>
            <ProviderRowActionButton onClick={openEditor} aria-label='Connect Mattermost'>
              {isDesktop ? 'Connect' : <AddIcon />}
            </ProviderRowActionButton>
          </ProviderActions>
        )}
      </div>
      {isOrgAdmin && mattermost && (
        <MattermostProviderRow
          integrationProviderRef={mattermost}
          orgName={orgName}
          onChangeServer={openEditor}
        />
      )}
      {isOrgAdmin && (isEditing || isLinkedServerNew) && (
        <MattermostServerDialog
          orgId={orgId}
          orgName={orgName}
          pinnedServerUrl={pinnedServerUrl}
          linkedServerUrl={isLinkedServerNew ? linkedServerUrl : null}
          onClose={closeEditor}
        />
      )}
    </div>
  )
}

export default MattermostProvider
