import {useId} from 'react'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import {Select} from '../../../ui/Select/Select'
import {SelectContent} from '../../../ui/Select/SelectContent'
import {SelectGroup} from '../../../ui/Select/SelectGroup'
import {SelectItem} from '../../../ui/Select/SelectItem'
import {SelectTrigger} from '../../../ui/Select/SelectTrigger'
import {SelectValue} from '../../../ui/Select/SelectValue'
import SCOPE_KIND_COPY from '../scope/scopeKindCopy'

interface Props {
  startOrgs: SupportStartOrg[]
  orgId: string
  onChange: (orgId: string) => void
  disabled?: boolean
}

const SupportNewThreadOrgSelect = ({startOrgs, orgId, onChange, disabled = false}: Props) => {
  const triggerId = useId()
  return (
    <div className='mb-3 flex items-center gap-3'>
      <label htmlFor={triggerId} className='shrink-0 font-semibold text-fg-secondary text-sm'>
        {SCOPE_KIND_COPY.organization.label}
      </label>
      <Select value={orgId} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={triggerId} className='h-9'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position='popper'>
          <SelectGroup>
            {startOrgs.map(({id, name}) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

export default SupportNewThreadOrgSelect
