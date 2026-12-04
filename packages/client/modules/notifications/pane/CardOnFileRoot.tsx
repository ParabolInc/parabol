import {Suspense} from 'react'
import cardOnFileQuery, {type CardOnFileQuery} from '../../../__generated__/CardOnFileQuery.graphql'
import ErrorBoundary from '../../../components/ErrorBoundary'
import useQueryLoaderNow from '../../../hooks/useQueryLoaderNow'
import CardOnFile from './CardOnFile'

interface Props {
  orgId: string
}

const CardOnFileRoot = ({orgId}: Props) => {
  const queryRef = useQueryLoaderNow<CardOnFileQuery>(cardOnFileQuery, {orgId}, 'store-and-network')
  return (
    <Suspense fallback={null}>
      <ErrorBoundary fallback={() => null}>
        {queryRef && <CardOnFile queryRef={queryRef} />}
      </ErrorBoundary>
    </Suspense>
  )
}

export default CardOnFileRoot
