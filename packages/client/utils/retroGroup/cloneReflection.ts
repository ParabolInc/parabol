import {Elevation} from '../../styles/elevation'
import {ZIndex} from '../../types/constEnums'
import fadeFromGroupCard from './fadeFromGroupCard'

const cloneReflection = (element: HTMLElement, reflectionId: string) => {
  const cloneContainer = document.createElement('div')
  cloneContainer.style.boxShadow = Elevation.CARD_DRAGGING
  cloneContainer.style.position = 'absolute'
  cloneContainer.style.left = '0'
  cloneContainer.style.top = '0'
  cloneContainer.style.pointerEvents = 'none'
  cloneContainer.style.zIndex = `${ZIndex.REFLECTION_IN_FLIGHT_LOCAL}`
  cloneContainer.id = `clone-${reflectionId}`
  const clone = element.cloneNode(true)
  cloneContainer.appendChild(clone)
  const embeddedEls = cloneContainer.querySelectorAll('[data-embedded]')
  embeddedEls.forEach((embeddedEl) => {
    embeddedEl.removeAttribute('data-embedded')
  })
  cloneContainer.querySelectorAll('[data-card-action]').forEach((actionEl) => {
    actionEl.remove()
  })
  document.body.appendChild(cloneContainer)
  embeddedEls.forEach(fadeFromGroupCard)
  return cloneContainer
}

export default cloneReflection
