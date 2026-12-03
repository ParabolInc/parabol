const collectText = (node: Node): string =>
  Array.from(node.childNodes)
    .map((child) => {
      if (!(child instanceof Element)) return child.textContent ?? ''
      return child.getAttribute('aria-hidden') === 'true' ? '' : collectText(child)
    })
    .join('')

const getAccessibleText = (element: Element) => collectText(element).trim()

export default getAccessibleText
