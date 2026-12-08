import * as Y from 'yjs'

export const isPageUserMention = (node: unknown): node is Y.XmlElement =>
  node instanceof Y.XmlElement && node.nodeName === 'pageUserMention'

export const getPageUserMentionElements = (fragment: Y.XmlFragment) =>
  Array.from(fragment.createTreeWalker(isPageUserMention)).filter(isPageUserMention)
