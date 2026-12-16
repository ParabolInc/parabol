import {useState} from 'react'
import type {ScaleValuePalettePicker_scale$key} from '../../__generated__/ScaleValuePalettePicker_scale.graphql'
import palettePickerOptions from '../../styles/palettePickerOptions'
import {Menu} from '../../ui/Menu/Menu'
import ScaleValuePalettePicker from '../meeting/components/ScaleValuePalettePicker'

interface Props {
  scaleRef: ScaleValuePalettePicker_scale$key
  label: string
  color: string
}

const paletteHexes = palettePickerOptions.map(({hex}) => hex)
const colorWheel = `conic-gradient(${[...paletteHexes, paletteHexes[0]].join(', ')})`

const PokerCardColorButton = ({scaleRef, label, color}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Menu
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <button
          type='button'
          aria-label={`Change the ${label} card’s color`}
          className='flex size-5 cursor-pointer items-center justify-center rounded-md border-0 bg-white/85 p-0 hover:bg-white data-[state=open]:bg-white'
        >
          <span className='size-3.5 rounded-full' style={{background: colorWheel}} />
        </button>
      }
    >
      <ScaleValuePalettePicker
        scale={scaleRef}
        scaleValueLabel={label}
        scaleValueColor={color}
        onClose={() => setIsOpen(false)}
      />
    </Menu>
  )
}

export default PokerCardColorButton
