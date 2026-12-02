import {useLocation, useNavigate} from '@tanstack/react-router'
import {useEffect, useState} from 'react'
import {useDebouncedSearch} from '../../../hooks/useDebouncedSearch'
import {Input} from '../../../ui/Input/Input'
import getSupportInboxSearchToWrite from './getSupportInboxSearchToWrite'

const SEARCH_LABEL = 'Search orgs, people, threads'

const SupportInboxSearch = () => {
  const routeSearch = useLocation({
    select: ({searchStr}) => new URLSearchParams(searchStr).get('q') ?? ''
  })
  const [searchInput, setSearchInput] = useState(routeSearch)
  const [previousRouteSearch, setPreviousRouteSearch] = useState(routeSearch)
  const {debouncedSearch} = useDebouncedSearch(searchInput)
  const navigate = useNavigate()

  if (routeSearch !== previousRouteSearch) {
    setPreviousRouteSearch(routeSearch)
    if (routeSearch.trim() !== debouncedSearch.trim() || debouncedSearch !== searchInput) {
      setSearchInput(routeSearch)
    }
  }

  useEffect(() => {
    const searchToWrite = getSupportInboxSearchToWrite({searchInput, debouncedSearch, routeSearch})
    if (searchToWrite === null) return
    navigate({
      to: '.',
      search: (prev) => ({...prev, q: searchToWrite}),
      replace: true
    })
  }, [searchInput, debouncedSearch, routeSearch])

  return (
    <Input
      aria-label={SEARCH_LABEL}
      placeholder={SEARCH_LABEL}
      maxLength={100}
      type='search'
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      className='h-9 bg-surface-card text-fg-primary'
    />
  )
}

export default SupportInboxSearch
