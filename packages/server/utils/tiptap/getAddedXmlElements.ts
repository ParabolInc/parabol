import * as Y from 'yjs'

export const getAddedXmlElements = <Attrs extends Record<string, any>>(
  e: Y.YEvent<any>,
  isMatch: (node: unknown) => node is Y.XmlElement<Attrs>
) => {
  const elements: Y.XmlElement<Attrs>[] = []
  e.changes.added.forEach((item) => {
    item.content.getContent().forEach((content) => {
      if (!(content instanceof Y.XmlElement)) return
      if (isMatch(content)) elements.push(content)
      for (const node of content.createTreeWalker(isMatch)) {
        if (isMatch(node)) elements.push(node)
      }
    })
  })
  return elements
}
