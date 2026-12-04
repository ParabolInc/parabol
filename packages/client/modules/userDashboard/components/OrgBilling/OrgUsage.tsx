import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {OrgUsage_organization$key} from '../../../../__generated__/OrgUsage_organization.graphql'
import Panel from '../../../../components/Panel/Panel'
import {cn} from '../../../../ui/cn'
import focusOutlineClassName from '../../../../ui/focusOutlineClassName'

interface Props {
  organizationRef: OrgUsage_organization$key
}

const OrgUsage = (props: Props) => {
  const {organizationRef} = props
  const organization = useFragment(
    graphql`
      fragment OrgUsage_organization on Organization {
        id
        allTeamsCount
        orgUserCount {
          activeUserCount
          inactiveUserCount
        }
      }
    `,
    organizationRef
  )

  const {id: orgId, allTeamsCount, orgUserCount} = organization
  const totalUserCount = orgUserCount.activeUserCount + orgUserCount.inactiveUserCount
  const countLinkClassName = cn(
    'cursor-pointer text-center text-accent hover:text-sky-600',
    focusOutlineClassName
  )

  return (
    <Panel className='mb-4 max-w-[976px]' label='Usage'>
      <div className='flex items-center justify-around border-hairline border-t border-solid p-4'>
        <Link to='/me/organizations/$orgId/teams' params={{orgId}} className={countLinkClassName}>
          <div className='mb-1 font-bold text-3xl text-fg-primary'>{allTeamsCount}</div>
          <div className='flex items-center justify-center text-base text-fg-secondary'>
            Total teams
          </div>
        </Link>
        <Link to='/me/organizations/$orgId/members' params={{orgId}} className={countLinkClassName}>
          <div className='mb-1 font-bold text-3xl text-fg-primary'>{totalUserCount}</div>
          <div className='flex items-center justify-center text-base text-fg-secondary'>
            Total members
          </div>
        </Link>
      </div>
    </Panel>
  )
}

export default OrgUsage
