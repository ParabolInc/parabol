import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import {Check} from '~/ui/icons'
import type {NewSupportThreadOrgResult_organization$key} from '../../../__generated__/NewSupportThreadOrgResult_organization.graphql'
import {cn} from '../../../ui/cn'
import getSupportOrgDomain from './getSupportOrgDomain'

export interface PickedSupportOrg {
  id: string
  name: string
}

interface Props {
  organization: NewSupportThreadOrgResult_organization$key
  isPicked: boolean
  onPick: (org: PickedSupportOrg) => void
}

const NewSupportThreadOrgResult = ({organization: organizationRef, isPicked, onPick}: Props) => {
  const organization = useFragment(
    graphql`
      fragment NewSupportThreadOrgResult_organization on Organization {
        id
        name
        activeDomain
        approvedDomains
      }
    `,
    organizationRef
  )
  const {id, name} = organization
  const domain = getSupportOrgDomain(organization)
  return (
    <button
      type='button'
      aria-pressed={isPicked}
      onClick={() => onPick({id, name})}
      className={cn(
        'focus-visible:-outline-offset-2 flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-accent',
        isPicked
          ? 'bg-surface-row-picked shadow-[inset_3px_0_0_var(--color-accent-active)]'
          : 'hover:bg-surface-hover'
      )}
    >
      <span className='flex min-w-0 flex-1 flex-col'>
        <span className='truncate font-semibold text-fg-primary text-sm'>{name}</span>
        <span className='truncate text-fg-secondary text-xs'>
          {domain ? `${domain} · ${id}` : id}
        </span>
      </span>
      {isPicked && <Check className='h-5 w-5 shrink-0 text-accent-active' />}
    </button>
  )
}

export default NewSupportThreadOrgResult
