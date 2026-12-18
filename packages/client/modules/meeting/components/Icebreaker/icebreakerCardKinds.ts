import type {ComponentType, SVGProps} from 'react'
import type {
  IcebreakerCardKind,
  IcebreakerPhaseFrag$data
} from '../../../../__generated__/IcebreakerPhaseFrag.graphql'
import {Chat, Image, LinearScale} from '../../../../ui/icons'

export type {IcebreakerCardKind}
export type IcebreakerSpectrum = NonNullable<IcebreakerPhaseFrag$data['spectrum']>

interface IcebreakerCardKindLook {
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  chipClassName: string
}

// each kind keeps one color wherever it shows, so it reads at a glance next to its icon and name
export const ICEBREAKER_CARD_KINDS: Record<IcebreakerCardKind, IcebreakerCardKindLook> = {
  picture: {label: 'Picture', Icon: Image, chipClassName: 'bg-rose-100 text-rose-800'},
  spectrum: {label: 'Spectrum', Icon: LinearScale, chipClassName: 'bg-aqua-100 text-aqua-800'},
  question: {label: 'Question', Icon: Chat, chipClassName: 'bg-fuscia-100 text-grape-700'}
}
