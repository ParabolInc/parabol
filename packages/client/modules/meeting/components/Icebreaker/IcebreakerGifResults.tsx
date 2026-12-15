import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {IcebreakerGifResultsQuery} from '../../../../__generated__/IcebreakerGifResultsQuery.graphql'

export interface PickedGif {
  id: string
  url: string
  width: number
  height: number
}

interface Props {
  queryRef: PreloadedQuery<IcebreakerGifResultsQuery>
  onPick: (gif: PickedGif) => void
}

const IcebreakerGifResults = ({queryRef, onPick}: Props) => {
  const data = usePreloadedQuery<IcebreakerGifResultsQuery>(
    graphql`
      query IcebreakerGifResultsQuery($query: String!) {
        searchGifs(query: $query, first: 24) {
          edges {
            node {
              id
              previewUrl: url(size: tiny)
              url: url(size: original)
            }
          }
        }
      }
    `,
    queryRef
  )
  const edges = data.searchGifs?.edges ?? []
  if (edges.length === 0) {
    return <p className='m-0 text-fg-muted text-sm'>No GIFs for those words. Try others.</p>
  }
  return (
    <div className='grid grid-cols-2 gap-1.5'>
      {edges.map(({node: {id, previewUrl, url}}) => (
        <button
          key={id}
          type='button'
          className='aspect-square cursor-pointer overflow-hidden rounded-sm border-0 bg-surface-well p-0'
          onClick={(e) => {
            const preview = e.currentTarget.querySelector('img')
            onPick({
              id,
              url,
              width: preview?.naturalWidth ?? 0,
              height: preview?.naturalHeight ?? 0
            })
          }}
        >
          <img src={previewUrl} alt='' loading='lazy' className='h-full w-full object-cover' />
        </button>
      ))}
    </div>
  )
}

export default IcebreakerGifResults
