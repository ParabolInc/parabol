import {
  type NavigateOptions,
  useLocation,
  useNavigate,
  useRouterState
} from '@tanstack/react-router'
import {type RefObject, useEffect, useState} from 'react'
import {useDebouncedSearch} from '../hooks/useDebouncedSearch'
import {Input} from '../ui/Input/Input'
import getSearchQueryToWrite from '../utils/getSearchQueryToWrite'

interface Props {
  label: string
  historyState?: NavigateOptions['state']
  inputRef?: RefObject<HTMLInputElement | null>
}

const SearchQueryInput = (props: Props) => {
  const {label, historyState, inputRef} = props
  const routeSearch = useLocation({
    select: ({searchStr}) => new URLSearchParams(searchStr).get('q') ?? ''
  })
  const [searchInput, setSearchInput] = useState(routeSearch)
  const [previousRouteSearch, setPreviousRouteSearch] = useState(routeSearch)
  const {debouncedSearch} = useDebouncedSearch(searchInput)
  const navigate = useNavigate()
  const isAnotherPathLoading = useRouterState({
    select: ({location, resolvedLocation}) =>
      !!resolvedLocation && location.pathname !== resolvedLocation.pathname
  })

  if (routeSearch !== previousRouteSearch) {
    setPreviousRouteSearch(routeSearch)
    if (routeSearch.trim() !== debouncedSearch.trim() || debouncedSearch !== searchInput) {
      setSearchInput(routeSearch)
    }
  }

  useEffect(() => {
    if (isAnotherPathLoading) return
    const searchQueryToWrite = getSearchQueryToWrite({searchInput, debouncedSearch, routeSearch})
    if (searchQueryToWrite === null) return
    navigate({
      to: '.',
      search: (prev) => ({...prev, q: searchQueryToWrite}),
      replace: true,
      state: historyState
    })
  }, [searchInput, debouncedSearch, routeSearch, isAnotherPathLoading])

  return (
    <Input
      ref={inputRef}
      aria-label={label}
      placeholder={label}
      maxLength={100}
      type='search'
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      className='h-9 bg-surface-card text-fg-primary'
    />
  )
}

export default SearchQueryInput
