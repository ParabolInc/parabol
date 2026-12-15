import type {CheckInTurnGif} from './CheckInTurn'

const IcebreakerGif = ({gif, size}: {gif: CheckInTurnGif; size: 'stage' | 'panel'}) => (
  <figure className='m-0 flex flex-col items-center gap-1'>
    <img
      src={gif.url}
      alt={`A GIF found by searching for ${gif.search}`}
      width={gif.width ?? undefined}
      height={gif.height ?? undefined}
      className={
        size === 'stage'
          ? 'h-auto max-h-72 max-w-full rounded-md'
          : 'h-auto max-h-40 max-w-full rounded-md'
      }
    />
    <figcaption className='text-fg-secondary text-xs'>{`Searched for “${gif.search}”`}</figcaption>
  </figure>
)

export default IcebreakerGif
