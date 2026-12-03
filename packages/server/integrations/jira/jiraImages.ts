import {createHash} from 'crypto'
import mime from 'mime-types'
import {parse} from 'node-html-parser'
import makeAppURL from 'parabol-client/utils/makeAppURL'
import appOrigin from '../../appOrigin'
import type {PartialPath} from '../../fileStorage/FileStoreManager'
import getFileStoreManager from '../../fileStorage/getFileStoreManager'
import {compressImage} from '../../utils/compressImage'
import {readBodyCapped} from '../../utils/fetchUntrusted'
import fetchWithRetry from '../../utils/fetchWithRetry'
import {Logger} from '../../utils/Logger'
import type AtlassianServerManager from './AtlassianServerManager'

const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB

const createImageUrlHash = (imageUrl: string) => {
  return createHash('sha256').update(imageUrl).digest('base64url')
}

// The reason we downloadAndCache is because Jira images may only be available to the team lead.
// We want to make the accessible to the whole team, so using the assetProxyHandler would not work
// Using the viewer's atlassian auth. If we used the team lead's auth, it would expose ANY asset if they had the URL
export const downloadAndCacheImage = async (
  manager: AtlassianServerManager,
  imageUrl: string,
  cloudId: string,
  teamId: string
): Promise<string | null> => {
  // OAuth 2.0 Bearer tokens only work via the Atlassian API gateway, not direct instance URLs.
  // Convert https://{instance}.atlassian.net/rest/... to https://api.atlassian.com/ex/jira/{cloudId}/rest/...
  const fetchUrl = imageUrl.replace(
    /^https:\/\/[^.]+\.atlassian\.net\/(rest\/)/,
    `https://api.atlassian.com/ex/jira/${cloudId}/$1`
  )
  let parsedFetchUrl: URL
  try {
    parsedFetchUrl = new URL(fetchUrl)
  } catch {
    return null
  }
  if (parsedFetchUrl.protocol !== 'https:' || parsedFetchUrl.hostname !== 'api.atlassian.com') {
    return null
  }

  let res: Response
  try {
    res = await fetchWithRetry(fetchUrl, {
      headers: {Authorization: `Bearer ${manager.accessToken}`},
      deadline: new Date(Date.now() + 20_000)
    })
  } catch (e) {
    Logger.log(`Jira Image Download fail: ${fetchUrl}`, e)
    return null
  }
  if (!res.ok) {
    await res.body?.cancel()
    Logger.log(`Jira Image Download fail: ${fetchUrl} (${res.status})`)
    return null
  }

  const contentType = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  const ext = contentType?.startsWith('image/') ? mime.extension(contentType) : null
  if (!ext) {
    await res.body?.cancel()
    return null
  }

  // an SVG would be stored with a generic type, which an <img> can't show, so it becomes an AVIF
  const isSVG = ext === 'svg'
  const hash = createImageUrlHash(fetchUrl)
  const partialPath = `Team/${teamId}/assets/${hash}.${isSVG ? 'avif' : ext}` as PartialPath

  const fileStoreManager = await getFileStoreManager()
  const exists = await fileStoreManager.checkExists(partialPath)
  if (exists) {
    await res.body?.cancel()
    return makeAppURL(appOrigin, `/assets/${partialPath}`)
  }

  let image: Buffer
  try {
    const downloadedImage = await readBodyCapped(res.body, MAX_IMAGE_SIZE)
    image = isSVG ? (await compressImage(downloadedImage, ext)).buffer : downloadedImage
  } catch (e) {
    Logger.log(`Jira Image read fail: ${fetchUrl}`, e)
    return null
  }

  return fileStoreManager.putUserFile(image, partialPath)
}

export const processJiraImages = async (
  manager: AtlassianServerManager,
  cloudId: string,
  teamId: string,
  descriptionHTML: string
): Promise<string> => {
  if (!descriptionHTML) return descriptionHTML

  const root = parse(descriptionHTML)
  const imgTags = root.getElementsByTagName('img')
  if (imgTags.length === 0) return descriptionHTML

  await Promise.all(
    imgTags.map(async (img) => {
      const imageUrl = img.getAttribute('src')
      if (!imageUrl) return

      const hostedUrl = await downloadAndCacheImage(manager, imageUrl, cloudId, teamId)
      if (hostedUrl) img.setAttribute('src', hostedUrl)
    })
  )

  return root.toString()
}
