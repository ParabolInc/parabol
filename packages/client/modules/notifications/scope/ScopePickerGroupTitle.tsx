import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type {ReactNode} from 'react'
import menuSectionTitleClass from '../../../ui/Menu/menuSectionTitleClass'

interface Props {
  id: string
  children: ReactNode
}

const ScopePickerGroupTitle = ({id, children}: Props) => (
  <DropdownMenu.Label id={id} className={menuSectionTitleClass}>
    {children}
  </DropdownMenu.Label>
)

export default ScopePickerGroupTitle
