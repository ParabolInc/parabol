import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {Fragment, type RefObject, useId} from 'react'
import type {ScopeOption} from './ScopeFilterValue'
import ScopePickerGroupTitle from './ScopePickerGroupTitle'
import ScopePickerOption from './ScopePickerOption'

interface Props {
  options: readonly ScopeOption[]
  firstOptionRef: RefObject<HTMLDivElement | null>
}

interface OptionGroup {
  title: string
  options: ScopeOption[]
}

const groupConsecutiveOptions = (options: readonly ScopeOption[]) =>
  options.reduce<OptionGroup[]>((groups, option) => {
    const title = option.group ?? ''
    const lastGroup = groups.at(-1)
    if (lastGroup?.title === title) lastGroup.options.push(option)
    else groups.push({title, options: [option]})
    return groups
  }, [])

const ScopePickerOptions = ({options, firstOptionRef}: Props) => {
  const groupIdPrefix = useId()
  const renderOption = (option: ScopeOption) => (
    <ScopePickerOption
      key={option.id}
      ref={option === options[0] ? firstOptionRef : undefined}
      option={option}
    />
  )
  if (!options.some(({group}) => group)) return <>{options.map(renderOption)}</>
  return (
    <>
      {groupConsecutiveOptions(options).map(({title, options: groupOptions}, index) => {
        const titleId = `${groupIdPrefix}-${index}`
        if (!title) return <Fragment key={titleId}>{groupOptions.map(renderOption)}</Fragment>
        return (
          <DropdownMenu.Group key={titleId} aria-labelledby={titleId}>
            <ScopePickerGroupTitle id={titleId}>{title}</ScopePickerGroupTitle>
            {groupOptions.map(renderOption)}
          </DropdownMenu.Group>
        )
      })}
    </>
  )
}

export default ScopePickerOptions
