import * as Y from 'yjs'
import appOrigin from '../../appOrigin'
import {isParabolHostedAsset} from '../../fileStorage/isParabolHostedAsset'
import {getPageAssetAttrs} from './getPageAssetAttrs'

const isPageScopedSrc = (src: string, pageCode: number) =>
  isParabolHostedAsset(src) &&
  new URL(src, appOrigin).pathname.startsWith(`/assets/Page/${pageCode}/`)

export const getPageScopedAssetSrcs = (state: Uint8Array, pageCode: number): string[] => {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  const srcs = new Set<string>()
  const assetNodes = doc
    .getXmlFragment('default')
    .createTreeWalker((node) => !!getPageAssetAttrs(node))
  for (const node of assetNodes) {
    const attrs = getPageAssetAttrs(node)
    if (!attrs || !(node instanceof Y.XmlElement)) continue
    attrs.forEach((attr) => {
      const src = node.getAttribute(attr)
      if (typeof src === 'string' && isPageScopedSrc(src, pageCode)) srcs.add(src)
    })
  }
  return [...srcs]
}
