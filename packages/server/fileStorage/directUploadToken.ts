import {sign, verify} from 'jsonwebtoken'
import ms from 'ms'
import type {PartialPath} from './FileStoreManager'

const AUDIENCE = 'userAssetUpload'
export const USER_ASSET_UPLOAD_LIFETIME_MS = ms('1d')
export const DIRECT_UPLOAD_SESSION_LIFETIME_MS = ms('7d')

export interface UserAssetUploadClaims {
  sub: string
  key: PartialPath
  size: number
  type: string
  name: string
}

const getSecret = () => Buffer.from(process.env.SERVER_SECRET!, 'base64')

export const signUserAssetUploadToken = (claims: UserAssetUploadClaims, expiresInSeconds: number) =>
  sign({...claims}, getSecret(), {
    algorithm: 'HS256',
    audience: AUDIENCE,
    expiresIn: expiresInSeconds
  })

export const verifyUserAssetUploadToken = (token: string): UserAssetUploadClaims | null => {
  try {
    const payload = verify(token, getSecret(), {algorithms: ['HS256'], audience: AUDIENCE})
    if (typeof payload !== 'object') return null
    const {sub, key, size, type, name} = payload
    if (
      typeof sub !== 'string' ||
      typeof key !== 'string' ||
      typeof size !== 'number' ||
      typeof type !== 'string' ||
      typeof name !== 'string'
    ) {
      return null
    }
    return {sub, key: key as PartialPath, size, type, name}
  } catch {
    return null
  }
}
