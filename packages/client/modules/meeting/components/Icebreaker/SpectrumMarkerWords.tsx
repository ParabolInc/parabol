import TypedText from '../../../../components/TypedText'

interface Props {
  words: string
  /** where the pin sits along the line, from 0 to 1 */
  position: number
}

const SpectrumMarkerWords = ({words, position}: Props) => (
  <>
    <p
      className='pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 m-0 @md:line-clamp-3 line-clamp-2 w-max max-w-[80cqw] rounded-xs bg-slate-700 px-2 py-1 text-center font-bold text-white text-xs leading-4'
      // shifting by the pin's own share of the line keeps the tooltip inside the picture at either end
      style={{transform: `translateX(-${position * 100}%)`}}
    >
      <TypedText text={words} />
    </p>
    <span
      aria-hidden
      className='-translate-x-1/2 pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 h-0 w-0 border-x-[6px] border-x-transparent border-t-[6px] border-t-slate-700'
    />
  </>
)

export default SpectrumMarkerWords
