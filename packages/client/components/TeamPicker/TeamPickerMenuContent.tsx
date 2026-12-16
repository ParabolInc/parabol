import type {DropdownMenuContentProps} from '@radix-ui/react-dropdown-menu'
import graphql from 'babel-plugin-relay/macro'
import {forwardRef} from 'react'
import {useFragment} from 'react-relay'
import type {TeamPickerMenuContent_teams$key} from '../../__generated__/TeamPickerMenuContent_teams.graphql'
import {MenuContent} from '../../ui/Menu/MenuContent'
import pickerMenuContentClassName from '../../ui/Menu/pickerMenuContentClassName'
import TeamPickerMenuList, {type TeamPickerMenuListProps} from './TeamPickerMenuList'

interface Props extends Omit<TeamPickerMenuListProps, 'teamsRef'> {
  teamsRef: TeamPickerMenuContent_teams$key
  align?: DropdownMenuContentProps['align']
}

// the radix menu portal clones its direct child with a ref, so this must forward it to the content
const TeamPickerMenuContent = forwardRef<HTMLDivElement, Props>((props, ref) => {
  const {teamsRef, align = 'start', ...listProps} = props
  const teams = useFragment(
    graphql`
      fragment TeamPickerMenuContent_teams on Team @relay(plural: true) {
        ...TeamPickerMenuList_teams
      }
    `,
    teamsRef
  )
  return (
    <MenuContent ref={ref} align={align} sideOffset={4} className={pickerMenuContentClassName}>
      <TeamPickerMenuList teamsRef={teams} {...listProps} />
    </MenuContent>
  )
})

export default TeamPickerMenuContent
