import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {NewBillingLeaderMenuQuery} from '~/__generated__/NewBillingLeaderMenuQuery.graphql'
import Avatar from '../../../../components/Avatar/Avatar'
import {EmptyDropdownMenuItemLabel} from '../../../../components/EmptyDropdownMenuItemLabel'
import HighlightedText from '../../../../components/HighlightedText'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import useSearchFilter from '../../../../hooks/useSearchFilter'
import SetOrgUserRoleMutation from '../../../../mutations/SetOrgUserRoleMutation'
import {MenuContent} from '../../../../ui/Menu/MenuContent'
import {MenuItem} from '../../../../ui/Menu/MenuItem'
import {MenuSearch} from '../../../../ui/Menu/MenuSearch'

interface Props {
  orgId: string
  queryRef: PreloadedQuery<NewBillingLeaderMenuQuery>
}

type Organization = NonNullable<NewBillingLeaderMenuQuery['response']['viewer']['organization']>

const getOrgUserPreferredName = (orgUser: Organization['organizationUsers']['edges'][0]) =>
  orgUser.node.user.preferredName

const NewBillingLeaderMenu = (props: Props) => {
  const {orgId, queryRef} = props
  const atmosphere = useAtmosphere()
  const {onError, onCompleted} = useMutationProps()
  const {viewer} = usePreloadedQuery<NewBillingLeaderMenuQuery>(
    graphql`
      query NewBillingLeaderMenuQuery($orgId: ID!) {
        viewer {
          organization(orgId: $orgId) {
            billingLeaders {
              userId
            }
            organizationUsers {
              edges {
                node {
                  id
                  user {
                    id
                    preferredName
                    picture
                  }
                }
              }
            }
          }
        }
      }
    `,
    queryRef
  )
  const {organization} = viewer
  const nonLeaderOrgUsers = useMemo(() => {
    if (!organization) return []
    const {organizationUsers, billingLeaders} = organization
    return organizationUsers.edges.filter((organizationUser) => {
      const {node} = organizationUser
      const {user} = node
      const {id: userId} = user
      return !billingLeaders.some((billingLeader) => {
        const {userId: billingLeaderId} = billingLeader
        return billingLeaderId === userId
      })
    })
  }, [organization])

  const {
    query,
    filteredItems: filteredOrgUsers,
    onQueryChange
  } = useSearchFilter(nonLeaderOrgUsers, getOrgUserPreferredName)

  const handleClick = (userId: string) => {
    const role = 'BILLING_LEADER' as const
    const variables = {orgId, userId, role}
    SetOrgUserRoleMutation(atmosphere, variables, {onError, onCompleted})
  }

  return (
    <MenuContent align='start'>
      <MenuSearch
        className='mt-1'
        placeholder='Search team members'
        onChange={onQueryChange}
        value={query}
      />
      {filteredOrgUsers.length === 0 && (
        <EmptyDropdownMenuItemLabel key='no-results'>
          No team members found!
        </EmptyDropdownMenuItemLabel>
      )}
      {filteredOrgUsers.slice(0, 10).map((organizationUser) => {
        const {node} = organizationUser
        const {user} = node
        const {id: userId, preferredName, picture} = user
        return (
          <MenuItem key={userId} onClick={() => handleClick(userId)}>
            <div className='pr-8'>
              <Avatar picture={picture} className='h-8 w-8' />
            </div>
            <HighlightedText query={query} text={preferredName} className='truncate' />
          </MenuItem>
        )
      })}
    </MenuContent>
  )
}

export default NewBillingLeaderMenu
