import {Suspense} from 'react'
import newSupportThreadOrgSearchQuery, {
  type NewSupportThreadOrgSearchQuery
} from '../../../__generated__/NewSupportThreadOrgSearchQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import {useQueryLoaderNowWithRetry} from '../../../hooks/useQueryLoaderNow'
import {Loader} from '../../../utils/relay/renderLoader'
import NewSupportThreadNotice from './NewSupportThreadNotice'
import type {PickedSupportOrg} from './NewSupportThreadOrgResult'
import NewSupportThreadOrgSearch from './NewSupportThreadOrgSearch'

const MAX_ORGANIZATIONS_SHOWN = 8

interface Props {
  search: string
  pickedOrgId: string | null
  onPick: (org: PickedSupportOrg) => void
}

const NewSupportThreadOrgSearchRoot = ({search, pickedOrgId, onPick}: Props) => {
  const {queryRef, error} = useQueryLoaderNowWithRetry<NewSupportThreadOrgSearchQuery>(
    newSupportThreadOrgSearchQuery,
    {search, first: MAX_ORGANIZATIONS_SHOWN},
    {preventSuspense: true}
  )
  const showError = ({message}: Error) => <NewSupportThreadNotice text={message} />
  if (error) return showError(error)
  return (
    <Suspense fallback={<Loader />}>
      <ErrorBoundary resetKey={search} fallback={showError}>
        {queryRef ? (
          <NewSupportThreadOrgSearch
            queryRef={queryRef}
            pickedOrgId={pickedOrgId}
            onPick={onPick}
          />
        ) : (
          <Loader />
        )}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NewSupportThreadOrgSearchRoot
