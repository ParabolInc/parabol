import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {UserProfileQuery} from '../../../__generated__/UserProfileQuery.graphql'
import DeleteAccount from '../../../components/DeleteAccount'
import Panel from '../../../components/Panel/Panel'
import useDocumentTitle from '../../../hooks/useDocumentTitle'
import AppearancePanel from './AppearancePanel'
import UserSettingsForm from './UserSettingsForm/UserSettingsForm'
import UserSettingsWrapper from './UserSettingsWrapper/UserSettingsWrapper'

interface Props {
  queryRef: PreloadedQuery<UserProfileQuery>
}

const query = graphql`
  query UserProfileQuery {
    viewer {
      ...DeleteAccount_viewer
      preferredName
      picture
    }
  }
`

const UserProfile = ({queryRef}: Props) => {
  const data = usePreloadedQuery<UserProfileQuery>(query, queryRef)
  const {viewer} = data
  useDocumentTitle('My Profile | Parabol', 'My Profile')
  return (
    <UserSettingsWrapper>
      <div className='w-full'>
        <Panel label='Profile' casing={'capitalize'}>
          <UserSettingsForm viewer={viewer} />
        </Panel>
        <AppearancePanel />
        <Panel label='Danger Zone' casing={'capitalize'}>
          <div className='border-hairline border-t p-4 text-center'>
            <DeleteAccount viewerRef={viewer} />
          </div>
        </Panel>
      </div>
    </UserSettingsWrapper>
  )
}

export default UserProfile
