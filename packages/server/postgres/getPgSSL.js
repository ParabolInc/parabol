const {existsSync, readFileSync} = require('fs')
const path = require('path')

const readCA = (sslDir) => {
  const caPath = path.join(sslDir, 'root.crt')
  try {
    return readFileSync(caPath)
  } catch (cause) {
    throw new Error(`POSTGRES_SSL_DIR is set, but its CA certificate ${caPath} cannot be read`, {
      cause
    })
  }
}

const readClientCertificate = (sslDir) => {
  const keyPath = path.join(sslDir, 'postgresql.key')
  const certPath = path.join(sslDir, 'postgresql.crt')
  if (!existsSync(keyPath) || !existsSync(certPath)) return {}
  return {key: readFileSync(keyPath), cert: readFileSync(certPath)}
}

const getPgSSL = () => {
  const {POSTGRES_SSL_DIR, POSTGRES_SSL_REJECT_UNAUTHORIZED} = process.env
  if (!POSTGRES_SSL_DIR) return undefined
  return {
    ca: readCA(POSTGRES_SSL_DIR),
    ...readClientCertificate(POSTGRES_SSL_DIR),
    rejectUnauthorized: POSTGRES_SSL_REJECT_UNAUTHORIZED !== 'false'
  }
}

module.exports = getPgSSL
