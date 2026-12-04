import {act} from 'react'
import sleep from '../../../utils/sleep'

const pressLetterKey = async (letter: string, target: Element = document.body) => {
  const keyDownCode = letter.toUpperCase().charCodeAt(0)
  const keyPressCode = letter.charCodeAt(0)
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: letter,
        keyCode: keyDownCode,
        which: keyDownCode,
        bubbles: true
      })
    )
    target.dispatchEvent(
      new KeyboardEvent('keypress', {
        key: letter,
        keyCode: keyPressCode,
        which: keyPressCode,
        bubbles: true
      })
    )
    await sleep(10)
  })
}

export default pressLetterKey
