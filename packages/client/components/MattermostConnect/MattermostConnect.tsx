import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {MattermostConnectQuery} from '../../__generated__/MattermostConnectQuery.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import Redirect from '../../routing/Redirect'
import MattermostConnectNotice from './MattermostConnectNotice'
import MattermostConnectOrgPicker from './MattermostConnectOrgPicker'

const query = graphql`
  query MattermostConnectQuery {
    viewer {
      organizations {
        id
        name
        isOrgAdmin
        integrationProviders {
          id
          mattermost {
            id
            serverBaseUrl
          }
        }
      }
    }
  }
`

interface Props {
  queryRef: PreloadedQuery<MattermostConnectQuery>
  serverUrl: string | null
}

const MattermostConnect = (props: Props) => {
  const {queryRef, serverUrl} = props
  const {viewer} = usePreloadedQuery<MattermostConnectQuery>(query, queryRef)
  useDocumentTitle('Connect Mattermost | Parabol', 'Connect Mattermost')
  if (!serverUrl) {
    return (
      <MattermostConnectNotice title='This link isn’t valid'>
        <p className='m-0'>It doesn’t name a Mattermost server Parabol can connect to.</p>
        <p className='m-0 text-fg-secondary'>
          Open the Parabol plugin’s settings in your Mattermost System Console and follow the
          connect link there again.
        </p>
      </MattermostConnectNotice>
    )
  }
  const adminOrgs = viewer.organizations
    .filter(({isOrgAdmin}) => isOrgAdmin)
    .map(({id, name, integrationProviders}) => ({
      id,
      name,
      pinnedServerUrl: integrationProviders.mattermost?.serverBaseUrl ?? null
    }))
  const [onlyAdminOrg] = adminOrgs
  if (!onlyAdminOrg) {
    return (
      <MattermostConnectNotice title='You can’t connect Mattermost yet'>
        <p className='m-0'>
          Only an organization admin can connect a Mattermost server, and you don’t administer any
          Parabol organization.
        </p>
        <p className='m-0 text-fg-secondary'>
          Send this page to an admin of your organization, or ask one to make you an admin.
        </p>
      </MattermostConnectNotice>
    )
  }
  if (adminOrgs.length === 1) {
    return (
      <Redirect
        to='/me/organizations/$orgId/integrations'
        params={{orgId: onlyAdminOrg.id}}
        search={{mattermostServer: serverUrl}}
        replace
      />
    )
  }
  return <MattermostConnectOrgPicker adminOrgs={adminOrgs} serverUrl={serverUrl} />
}

export default MattermostConnect
