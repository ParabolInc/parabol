import {Suspense} from 'react'
import type {IcebreakerGifResultsQuery} from '../../../../__generated__/IcebreakerGifResultsQuery.graphql'
import icebreakerGifResultsQuery from '../../../../__generated__/IcebreakerGifResultsQuery.graphql'
import useQueryLoaderNow from '../../../../hooks/useQueryLoaderNow'
import IcebreakerGifResults from './IcebreakerGifResults'

interface Props {
  searchWords: string
  onPick: (gifUrl: string) => void
}

const IcebreakerGifResultsRoot = ({searchWords, onPick}: Props) => {
  const queryRef = useQueryLoaderNow<IcebreakerGifResultsQuery>(icebreakerGifResultsQuery, {
    query: searchWords
  })
  return (
    <Suspense fallback={<p className='m-0 text-fg-muted text-sm'>Finding GIFs…</p>}>
      {queryRef && <IcebreakerGifResults queryRef={queryRef} onPick={onPick} />}
    </Suspense>
  )
}

export default IcebreakerGifResultsRoot
