import TypedText from '../../../../components/TypedText'
import IcebreakerGif from './IcebreakerGif'
import type {IcebreakerTurnGif} from './IcebreakerTurn'

interface Props {
  gif: IcebreakerTurnGif
  caption: string | null
  alt: string
}

// a printed photo: the caption belongs to the picture, written in its margin, whoever chose it
const IcebreakerPolaroid = ({gif, caption, alt}: Props) => (
  <figure className='m-0 w-fit max-w-full rotate-[-1.5deg] rounded-xs bg-white px-3 pt-3 pb-4 shadow-[0_3px_14px_rgba(45,45,57,0.2)]'>
    <IcebreakerGif gif={gif} alt={alt} size='stage' />
    <figcaption className='wrap-break-word min-h-6 pt-3 text-center text-lg text-slate-800 leading-6 [contain:inline-size]'>
      {caption && <TypedText text={caption} />}
    </figcaption>
  </figure>
)

export default IcebreakerPolaroid
