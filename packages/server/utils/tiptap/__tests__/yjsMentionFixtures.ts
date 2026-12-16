import * as Y from 'yjs'

export const asUser = (userId: string) => ({
  source: 'connection',
  connection: {context: {userId}}
})

export const asServer = () => ({source: 'local', context: {}})

export const mentionElement = (mentionedUserId: string, label?: string) => {
  const mention = new Y.XmlElement('pageUserMention')
  mention.setAttribute('id', mentionedUserId)
  if (label !== undefined) mention.setAttribute('label', label)
  return mention
}

export const paragraphElement = (...children: Y.XmlElement[]) => {
  const paragraph = new Y.XmlElement('paragraph')
  paragraph.insert(0, children)
  return paragraph
}
