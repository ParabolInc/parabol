import {PokerCards} from '../../types/constEnums'
import getRotatedBBox from '../../utils/getRotatedBBox'

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

// production's PokerCardDeck fan: a tilt and a radius that grow with the number of cards.
// width and height bound the cards above the fold, so a column can make room for its hand
export const getFanLayout = (cardCount: number) => {
  const tilt = 0.256 * cardCount + 5.94
  const radius = 105 * cardCount + 435
  const rotationPerCard = (tilt * 2) / cardCount
  const initialRotation = ((cardCount - 1) / 2) * -rotationPerCard
  const {height: tiltedHeight} = getRotatedBBox(tilt, PokerCards.WIDTH, PokerCards.HEIGHT)
  const pxBelowFold = tiltedHeight * (1 - PokerCards.MAX_HIDDEN)
  const outerRadians = toRadians(Math.abs(initialRotation))
  const yOffset = radius * Math.cos(outerRadians) - pxBelowFold
  const outerHalfWidth =
    (PokerCards.WIDTH / 2) * Math.cos(outerRadians) +
    (PokerCards.HEIGHT / 2) * Math.sin(outerRadians)
  const width = 2 * (radius * Math.sin(outerRadians) + outerHalfWidth)
  const height = radius * (1 - Math.cos(outerRadians)) + pxBelowFold
  const slotWidth = radius * Math.sin(toRadians(rotationPerCard))
  return {radius, rotationPerCard, initialRotation, yOffset, width, height, slotWidth}
}

export const getFanCardTransform = (layout: ReturnType<typeof getFanLayout>, idx: number) => {
  const rotation = layout.initialRotation + layout.rotationPerCard * idx
  const radians = toRadians(rotation)
  const x = layout.radius * Math.sin(radians)
  const y = -layout.radius * Math.cos(radians) + layout.yOffset
  return `translate(${x}px, ${y}px) rotate(${rotation}deg)`
}
