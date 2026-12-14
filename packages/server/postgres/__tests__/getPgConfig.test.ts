import {mkdtempSync, rmSync, writeFileSync} from 'fs'
import {tmpdir} from 'os'
import path from 'path'
import getPgConfig from '../getPgConfig'

const SSL_ENV_NAMES = ['POSTGRES_SSL_DIR', 'POSTGRES_SSL_REJECT_UNAUTHORIZED'] as const
const originalSSLEnv = Object.fromEntries(SSL_ENV_NAMES.map((name) => [name, process.env[name]]))

let sslDir: string

const writeSSLFiles = (fileNames: string[]) => {
  fileNames.forEach((fileName) => writeFileSync(path.join(sslDir, fileName), fileName))
}

const getSSL = () => {
  const config = getPgConfig()
  return 'ssl' in config ? config.ssl : undefined
}

beforeEach(() => {
  sslDir = mkdtempSync(path.join(tmpdir(), 'pg-ssl-'))
  SSL_ENV_NAMES.forEach((name) => delete process.env[name])
})

afterEach(() => {
  rmSync(sslDir, {recursive: true, force: true})
  SSL_ENV_NAMES.forEach((name) => {
    const originalValue = originalSSLEnv[name]
    if (originalValue === undefined) delete process.env[name]
    else process.env[name] = originalValue
  })
})

test('leaves ssl out when POSTGRES_SSL_DIR is unset, so node-pg reads PGSSLMODE', () => {
  expect('ssl' in getPgConfig()).toBe(false)
})

test('leaves ssl out when POSTGRES_SSL_DIR is empty', () => {
  process.env.POSTGRES_SSL_DIR = ''
  expect('ssl' in getPgConfig()).toBe(false)
})

test('fails when POSTGRES_SSL_DIR has no root.crt', () => {
  process.env.POSTGRES_SSL_DIR = sslDir
  writeSSLFiles(['postgresql.key', 'postgresql.crt'])
  expect(getPgConfig).toThrow(/POSTGRES_SSL_DIR.*root\.crt/)
})

test('verifies the server with root.crt alone', () => {
  process.env.POSTGRES_SSL_DIR = sslDir
  writeSSLFiles(['root.crt'])
  expect(getSSL()).toStrictEqual({ca: Buffer.from('root.crt'), rejectUnauthorized: true})
})

test('adds the client certificate when its key and cert are both present', () => {
  process.env.POSTGRES_SSL_DIR = sslDir
  writeSSLFiles(['root.crt', 'postgresql.key', 'postgresql.crt'])
  expect(getSSL()).toStrictEqual({
    ca: Buffer.from('root.crt'),
    key: Buffer.from('postgresql.key'),
    cert: Buffer.from('postgresql.crt'),
    rejectUnauthorized: true
  })
})

test('leaves the client certificate out when its cert is missing', () => {
  process.env.POSTGRES_SSL_DIR = sslDir
  writeSSLFiles(['root.crt', 'postgresql.key'])
  expect(getSSL()).toStrictEqual({ca: Buffer.from('root.crt'), rejectUnauthorized: true})
})

test('skips verification when POSTGRES_SSL_REJECT_UNAUTHORIZED is false', () => {
  process.env.POSTGRES_SSL_DIR = sslDir
  process.env.POSTGRES_SSL_REJECT_UNAUTHORIZED = 'false'
  writeSSLFiles(['root.crt'])
  expect(getSSL()).toMatchObject({rejectUnauthorized: false})
})
