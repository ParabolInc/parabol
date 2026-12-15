import {Suspense} from 'react'
import type {IcebreakerGifResultsQuery} from '../../../../__generated__/IcebreakerGifResultsQuery.graphql'
import icebreakerGifResultsQuery from '../../../../__generated__/IcebreakerGifResultsQuery.graphql'
import useQueryLoaderNow from '../../../../hooks/useQueryLoaderNow'
import IcebreakerGifResults, {type PickedGif} from './IcebreakerGifResults'

interface Props {
  searchWords: string
  onPick: (gif: PickedGif) => void
}

// mounted only once someone has typed, so nobody is handed a grid of trending GIFs to pick from
const IcebreakerGifResultsRoot = ({searchWords, onPick}: Props) => {
  const queryRef = useQueryLoaderNow<IcebreakerGifResultsQuery>(icebreakerGifResultsQuery, {
    query: searchWords
  })
  return (
    <Suspense fallback={<p className='m-0 text-fg-muted text-sm'>Searching…</p>}>
      {queryRef && <IcebreakerGifResults queryRef={queryRef} onPick={onPick} />}
    </Suspense>
  )
}

export default IcebreakerGifResultsRoot
