import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {MySecurityQuery} from '../../../../__generated__/MySecurityQuery.graphql'
import useDocumentTitle from '../../../../hooks/useDocumentTitle'
import ConnectedApps from '../ConnectedApps'
import PersonalAccessTokens from '../PersonalAccessTokens'
import UserSettingsWrapper from '../UserSettingsWrapper/UserSettingsWrapper'
import SignInPanel from './SignInPanel'

interface Props {
  queryRef: PreloadedQuery<MySecurityQuery>
}

const query = graphql`
  query MySecurityQuery {
    viewer {
      ...SignInPanel_viewer
      ...PersonalAccessTokens_viewer
      ...ConnectedApps_viewer
    }
  }
`

const MySecurity = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<MySecurityQuery>(query, queryRef)
  useDocumentTitle('Security | Parabol', 'Security')
  return (
    <UserSettingsWrapper>
      <div className='w-full'>
        <SignInPanel viewerRef={viewer} />
        <PersonalAccessTokens viewerRef={viewer} />
        <ConnectedApps viewerRef={viewer} />
      </div>
    </UserSettingsWrapper>
  )
}

export default MySecurity
