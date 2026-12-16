import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageSharedWith_page$key} from '../../../__generated__/PageSharedWith_page.graphql'
import TeamUpdatesAvatarStack from '../../../components/TeamPrompt/structured/TeamUpdatesAvatarStack'

interface Props {
  page: PageSharedWith_page$key
}

const PageSharedWith = ({page: pageRef}: Props) => {
  const page = useFragment(
    graphql`
      fragment PageSharedWith_page on Page {
        access {
          users {
            user {
              id
              preferredName
              picture
            }
          }
          guests {
            email
          }
          teams {
            team {
              id
            }
          }
          organizations {
            organization {
              id
            }
          }
        }
      }
    `,
    pageRef
  )
  const {users, guests, teams, organizations} = page.access
  const sharedWithCount = users.length + guests.length + teams.length + organizations.length
  if (sharedWithCount === 0) return null
  return (
    <>
      <TeamUpdatesAvatarStack members={users.map(({user}) => user)} />
      <span>Shared with {sharedWithCount}</span>
    </>
  )
}

export default PageSharedWith
