import {useId} from 'react'
import {useDebouncedSearch} from '../../../hooks/useDebouncedSearch'
import {Input} from '../../../ui/Input/Input'
import NewSupportThreadOrgSearchRoot from './NewSupportThreadOrgSearchRoot'

interface Props {
  search: string
  onSearchChange: (search: string) => void
  pickedOrgId: string | null
  onPick: (orgId: string) => void
}

const NewSupportThreadOrgField = ({search, onSearchChange, pickedOrgId, onPick}: Props) => {
  const searchInputId = useId()
  const {debouncedSearch} = useDebouncedSearch(search)
  const searchText = debouncedSearch.trim()
  return (
    <div className='flex flex-col gap-2'>
      <label htmlFor={searchInputId} className='font-semibold text-sm'>
        Organization
      </label>
      <Input
        id={searchInputId}
        type='search'
        placeholder='Search by name, domain or ID'
        maxLength={100}
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      {searchText && (
        <NewSupportThreadOrgSearchRoot
          search={searchText}
          pickedOrgId={pickedOrgId}
          onPick={onPick}
        />
      )}
    </div>
  )
}

export default NewSupportThreadOrgField
