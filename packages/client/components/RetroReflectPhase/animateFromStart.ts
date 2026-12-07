// A card can still grow before the animation starts, like when its editor adds a line after a list,
// so this keeps updating the starting position until then
const animateFromStart = (el: HTMLElement, moveToStart: () => void, animate: () => void) => {
  moveToStart()
  requestAnimationFrame(() => {
    moveToStart()
    requestAnimationFrame(() => {
      moveToStart()
      // Applies the latest position, so the transition starts from there
      el.getBoundingClientRect()
      animate()
    })
  })
}

export default animateFromStart
