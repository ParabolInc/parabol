import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {MattermostConnectQuery} from '../../__generated__/MattermostConnectQuery.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import MattermostConnectForm from './MattermostConnectForm'
import MattermostConnectNotice from './MattermostConnectNotice'

const query = graphql`
  query MattermostConnectQuery {
    viewer {
      organizations {
        id
        name
        isOrgAdmin
      }
      ...MattermostConnectForm_viewer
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
  const [connectedOrgId, setConnectedOrgId] = useState<string | null>(null)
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
  const connectedOrg = viewer.organizations.find(({id}) => id === connectedOrgId)
  if (connectedOrg) {
    return (
      <MattermostConnectNotice title='Mattermost is connected'>
        <p className='m-0'>
          <span className='font-semibold'>{connectedOrg.name}</span> is connected to{' '}
          <span className='font-semibold'>{serverUrl}</span>.
        </p>
        <p className='m-0 text-fg-secondary'>
          Its team members can now link Mattermost channels to their Parabol teams from Mattermost.
        </p>
      </MattermostConnectNotice>
    )
  }
  if (!viewer.organizations.some(({isOrgAdmin}) => isOrgAdmin)) {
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
  return (
    <MattermostConnectForm
      viewerRef={viewer}
      serverUrl={serverUrl}
      onConnected={setConnectedOrgId}
    />
  )
}

export default MattermostConnect
