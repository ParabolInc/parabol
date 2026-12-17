import useWindowHeight from '../../../../hooks/useWindowHeight'
import type {IcebreakerTurnGif} from './IcebreakerTurn'

const PANEL_MAX_HEIGHT = 224
const STAGE_MAX_HEIGHT = 288
const STAGE_MIN_HEIGHT = 170
// what the rest of a spectator's stage takes up: a shorter picture on a shorter window keeps its caption clear of the reaction row
const STAGE_OTHER_PX = 730

interface Props {
  gif: IcebreakerTurnGif
  alt: string
  size: 'stage' | 'panel'
}

const IcebreakerGif = ({gif, alt, size}: Props) => {
  const windowHeight = useWindowHeight()
  const maxHeight =
    size === 'panel'
      ? PANEL_MAX_HEIGHT
      : Math.min(STAGE_MAX_HEIGHT, Math.max(STAGE_MIN_HEIGHT, windowHeight - STAGE_OTHER_PX))
  const {width, height} = gif
  // scaling both sides keeps the picture's shape; capping only the height would squash a tall one
  const scale = width && height ? Math.min(1, maxHeight / height) : 1
  return (
    <img
      src={gif.url}
      alt={alt}
      width={width ? Math.round(width * scale) : undefined}
      height={height ? Math.round(height * scale) : undefined}
      style={height ? undefined : {maxHeight}}
      className='block h-auto max-w-full rounded-md'
    />
  )
}

export default IcebreakerGif
