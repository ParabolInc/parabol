import {useState} from 'react'
import useTypedText from '../hooks/useTypedText'

interface Props {
  text: string
}

// The letters still to come, or still being erased, hold their places unseen, so the text takes its final size
// once and each letter lands where it stays, even in centered text that would otherwise slide on every keystroke
const TypedText = ({text}: Props) => {
  const [typedText] = useTypedText(text, {initialText: ''})
  const [currentText, setCurrentText] = useState(text)
  const [replacedText, setReplacedText] = useState('')
  if (text !== currentText) {
    setReplacedText(currentText)
    setCurrentText(text)
  }
  const heldText =
    [text, replacedText].find((candidate) => candidate.startsWith(typedText)) ?? typedText
  return (
    <>
      <span className='sr-only'>{text}</span>
      <span aria-hidden>
        {typedText}
        <span className='invisible'>{heldText.slice(typedText.length)}</span>
      </span>
    </>
  )
}

export default TypedText
