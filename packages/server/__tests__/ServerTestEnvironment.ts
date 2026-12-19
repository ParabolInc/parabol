import path from 'node:path'
import NodeEnvironment from 'jest-environment-node'

export default class ServerTestEnvironment extends NodeEnvironment {
  private readonly isIntegrationSuite: boolean

  constructor(...args: ConstructorParameters<typeof NodeEnvironment>) {
    super(...args)
    const [{projectConfig}, {testPath}] = args
    this.isIntegrationSuite = testPath.startsWith(
      path.join(projectConfig.rootDir, '__tests__', path.sep)
    )
  }

  // Each file's module registry opens its own pg pool. run_finish follows every afterAll, so a suite's own cleanup can still query
  async handleTestEvent(event: {name: string}) {
    if (event.name !== 'run_finish' || !this.isIntegrationSuite) return
    const {closeTestConnections} = this.global
    if (typeof closeTestConnections === 'function') await closeTestConnections()
  }
}
