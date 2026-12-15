import type {ComponentType, SVGProps} from 'react'
import {Chat, Image, LinearScale} from '../../../../ui/icons'

export type CheckInCardKind = 'question' | 'picture' | 'spectrum'

interface CheckInCardKindLook {
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  chipClassName: string
}

// each kind keeps one color wherever it shows, so it reads at a glance next to its icon and name
export const CHECK_IN_CARD_KINDS: Record<CheckInCardKind, CheckInCardKindLook> = {
  picture: {label: 'Picture', Icon: Image, chipClassName: 'bg-rose-100 text-rose-800'},
  spectrum: {label: 'Spectrum', Icon: LinearScale, chipClassName: 'bg-aqua-100 text-aqua-800'},
  question: {label: 'Question', Icon: Chat, chipClassName: 'bg-fuscia-100 text-grape-700'}
}
