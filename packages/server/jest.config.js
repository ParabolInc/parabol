module.exports = {
  testEnvironment: './__tests__/ServerTestEnvironment.ts',
  transform: {
    '\\.(png|jpg)$': '<rootDir>/../client/jest-transform-svg.js',
    '\\.(gql|graphql)$': './__tests__/jest-transform-graphql-shim.js',
    '^.+\\.(t|j)sx?$': [
      '@swc/jest',
      {
        jsc: {
          transform: {
            react: {
              runtime: 'automatic'
            },
            // abstract classes will lose their default values when compiled with SWC
            useDefineForClassFields: false
          }
        }
      }
    ]
  },
  transformIgnorePatterns: ['/marked\.esm\.js/'],
  modulePaths: ['<rootDir>/packages/'],
  moduleNameMapper: {
    '^server/(.*)': ['<rootDir>/$1'],
    'parabol-client/(.*)': ['<rootDir>/../client/$1'],
    '~/(.*)': ['<rootDir>/../client/$1']
  },
  testRegex: '/__tests__/.*.test\\.ts?$',
  globals: {
    __APP_VERSION__: 'test',
    __PRODUCTION__: false,
    __NESTED_USAGE__: null,
    __NESTED_TYPE_DEFS__: null
  },
  setupFiles: ['./__tests__/setWorkerServerId.ts'],
  setupFilesAfterEnv: ['./__tests__/setup.ts'],
  globalSetup: './__tests__/globalSetup.ts',
  globalTeardown: './__tests__/globalTeardown.ts',
  clearMocks: true
}
