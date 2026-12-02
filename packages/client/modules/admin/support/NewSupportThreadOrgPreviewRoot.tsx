import {Suspense} from 'react'
import newSupportThreadOrgPreviewQuery, {
  type NewSupportThreadOrgPreviewQuery
} from '../../../__generated__/NewSupportThreadOrgPreviewQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import {Loader} from '../../../utils/relay/renderLoader'
import NewSupportThreadOrgPreview from './NewSupportThreadOrgPreview'

interface Props {
  orgId: string
  onReadyChange: (isReady: boolean) => void
}

const NewSupportThreadOrgPreviewRoot = ({orgId, onReadyChange}: Props) => {
  const queryRef = useQueryLoaderNow<NewSupportThreadOrgPreviewQuery>(
    newSupportThreadOrgPreviewQuery,
    {orgId},
    'store-and-network'
  )
  return (
    <Suspense fallback={<Loader />}>
      <ErrorBoundary
        fallback={({message}) => <p className='m-0 text-fg-secondary text-sm'>{message}</p>}
      >
        {queryRef ? (
          <NewSupportThreadOrgPreview queryRef={queryRef} onReadyChange={onReadyChange} />
        ) : (
          <Loader />
        )}
      </ErrorBoundary>
    </Suspense>
  )
}

export default NewSupportThreadOrgPreviewRoot
