import {useState} from 'react'
import useTypedText from '../../../../hooks/useTypedText'

interface Props {
  words: string
  /** where the pin sits along the line, from 0 to 1 */
  position: number
}

const SpectrumMarkerWords = ({words, position}: Props) => {
  const [typedWords] = useTypedText(words, {initialText: ''})
  const [currentWords, setCurrentWords] = useState(words)
  const [replacedWords, setReplacedWords] = useState('')
  if (words !== currentWords) {
    setReplacedWords(currentWords)
    setCurrentWords(words)
  }
  // letters still to come, or still being erased, hold their places unseen, so the tooltip changes size once
  // and each letter lands where it stays, instead of a centered line sliding on every keystroke
  const heldWords = [words, replacedWords].find((text) => text.startsWith(typedWords)) ?? typedWords
  const untypedWords = heldWords.slice(typedWords.length)
  return (
    <>
      <p
        className='pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 m-0 @md:line-clamp-3 line-clamp-2 w-max max-w-[80cqw] rounded-xs bg-slate-700 px-2 py-1 text-center font-bold text-white text-xs leading-4'
        // shifting by the pin's own share of the line keeps the tooltip inside the picture at either end
        style={{transform: `translateX(-${position * 100}%)`}}
      >
        <span className='sr-only'>{words}</span>
        <span aria-hidden>
          {typedWords}
          <span className='opacity-0'>{untypedWords}</span>
        </span>
      </p>
      <span
        aria-hidden
        className='-translate-x-1/2 pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 h-0 w-0 border-x-[6px] border-x-transparent border-t-[6px] border-t-slate-700'
      />
    </>
  )
}

export default SpectrumMarkerWords
