import {Select} from '../../ui/Select/Select'
import {SelectContent} from '../../ui/Select/SelectContent'
import {SelectItem} from '../../ui/Select/SelectItem'
import {SelectTrigger} from '../../ui/Select/SelectTrigger'
import {SelectValue} from '../../ui/Select/SelectValue'
import type {BrowseFilter} from './browseTemplates'

interface Props {
  filters: BrowseFilter[]
  filterId: string
  onSelectFilter: (filterId: string) => void
}

const BrowseFilterSelect = (props: Props) => {
  const {filters, filterId, onSelectFilter} = props
  return (
    <Select value={filterId} onValueChange={onSelectFilter}>
      <SelectTrigger
        aria-label='Show templates'
        className='h-11 w-auto shrink-0 gap-1.5 rounded-md px-3'
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position='popper' align='end'>
        {filters.map(({id, label, count}) => (
          <SelectItem key={id} value={id}>
            {label} <span className='text-fg-muted'>{count}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default BrowseFilterSelect
