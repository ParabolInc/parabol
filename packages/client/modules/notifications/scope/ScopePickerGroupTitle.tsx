import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type {ReactNode} from 'react'
import menuSectionTitleClass from '../../../ui/Menu/menuSectionTitleClass'

interface Props {
  children: ReactNode
}

const ScopePickerGroupTitle = ({children}: Props) => (
  <DropdownMenu.Label className={menuSectionTitleClass}>{children}</DropdownMenu.Label>
)

export default ScopePickerGroupTitle
