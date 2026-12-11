declare module '*.jpeg'
declare module '*.jpg'
declare module '*.png' {
  const value: string
  export = value
}
declare module '*.svg'
declare module '*.mp3'
declare module '*.woff2'
// bundler-handled, imported for side effects only. TS7 errors (TS2882) without this
declare module '*.css'

declare module 'babel-plugin-relay/macro' {
  export {graphql as default} from 'react-relay'
}

declare module '*.graphql' {
  const value: string
  export = value
}

declare module 'react-copy-to-clipboard'
declare module '@authenio/samlify-node-xmllint'
declare module 'node-env-flag'
declare module '*getProjectRoot'
declare module 'tayden-clusterfck'
declare module 'jest-extended'
declare module 'object-hash'
declare module 'string-score'

declare module '*workerManifest.js' {
  const manifest: {
    monacoJSONWorker: string[]
    monacoGraphQLWorker: string[]
    monacoWorker: string[]
  }
  export = manifest
}

declare let __webpack_public_path__: string
declare const __PRODUCTION__: boolean
// in a production build, the nested GitHub, GitLab & Linear fields that the app's persisted operations use
declare const __NESTED_USAGE__: Record<string, readonly string[]> | null
// in a production build, each nested endpoint's types pruned to that usage, keyed by its prefix
declare const __NESTED_TYPE_DEFS__: Record<string, string> | null
declare const __APP_VERSION__: string
declare const __COMMIT_HASH__: string

interface Window {
  __ACTION__: {
    google: string
    googleAnalytics: string
    mattermostWebhookIntegrationDisabled: boolean | undefined
    msTeamsWebhookIntegrationDisabled: boolean | undefined
    publicPath: string
    slack: string
    stripe: string
    oauth2Redirect: string
    hasOpenAI: boolean
    prblIn: string | undefined
    AUTH_INTERNAL_ENABLED: boolean
    AUTH_GOOGLE_ENABLED: boolean
    AUTH_MICROSOFT_ENABLED: boolean
    AUTH_SSO_ENABLED: boolean
    microsoftTenantId: string
    microsoft: string
    GLOBAL_BANNER_ENABLED: boolean
    GLOBAL_BANNER_TEXT: string
    GLOBAL_BANNER_BG_COLOR: string
    GLOBAL_BANNER_COLOR: string
    GIF_PROVIDER: 'gifabol' | 'klipy' | ''
    IS_SINGLE_ORG: boolean
    SUPPORT_CHAT_ENABLED: boolean
    SUPPORT_EMAIL_ENABLED: boolean
    SUPPORT_EMAIL_ADDRESS: string
    vapidPublicKey: string | undefined
  }
}
declare type Json = null | boolean | number | string | Json[] | {[key: string]: Json}
