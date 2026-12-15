import type {CheckInTurnGif} from './CheckInTurn'

interface Props {
  gif: CheckInTurnGif
  alt: string
  size: 'stage' | 'panel'
}

const IcebreakerGif = ({gif, alt, size}: Props) => (
  <img
    src={gif.url}
    alt={alt}
    width={gif.width ?? undefined}
    height={gif.height ?? undefined}
    className={
      size === 'stage'
        ? 'block h-auto max-h-72 max-w-full rounded-md'
        : 'block h-auto max-h-56 max-w-full rounded-md'
    }
  />
)

export default IcebreakerGif
