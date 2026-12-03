import {Suspense} from 'react'
import addSupportPersonMenuQuery, {
  type AddSupportPersonMenuQuery
} from '../../../__generated__/AddSupportPersonMenuQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import MenuSkeletonRows from '../../../ui/Menu/MenuSkeletonRows'
import AddSupportPersonMenu from './AddSupportPersonMenu'

interface Props {
  orgId: string
  memberUserIds: readonly string[]
  onAdd: (userId: string) => void
}

const AddSupportPersonMenuRoot = ({orgId, memberUserIds, onAdd}: Props) => {
  const queryRef = useQueryLoaderNow<AddSupportPersonMenuQuery>(
    addSupportPersonMenuQuery,
    {orgId},
    'store-and-network'
  )
  const skeleton = <MenuSkeletonRows count={3} />
  return (
    <Suspense fallback={skeleton}>
      <ErrorBoundary fallback={() => null}>
        {queryRef ? (
          <AddSupportPersonMenu queryRef={queryRef} memberUserIds={memberUserIds} onAdd={onAdd} />
        ) : (
          skeleton
        )}
      </ErrorBoundary>
    </Suspense>
  )
}

export default AddSupportPersonMenuRoot
