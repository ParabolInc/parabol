import {Times} from '../../types/constEnums'

const fadeFromGroupCard = (card: Element) => {
  card.animate(
    {backgroundColor: ['var(--color-surface-group-card)', 'var(--color-surface-card)']},
    {duration: Times.REFLECTION_MARKER_FADE_DURATION, easing: 'ease-out'}
  )
}

export default fadeFromGroupCard
