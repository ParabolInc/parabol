export const collectText = (node: Node, isLeftOut: (element: Element) => boolean): string =>
  Array.from(node.childNodes)
    .map((child) => {
      if (!(child instanceof Element)) return child.textContent ?? ''
      return isLeftOut(child) ? '' : collectText(child, isLeftOut)
    })
    .join('')

const getAccessibleText = (element: Element) =>
  collectText(element, (child) => child.getAttribute('aria-hidden') === 'true').trim()

export default getAccessibleText
