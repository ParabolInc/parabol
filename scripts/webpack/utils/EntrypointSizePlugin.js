const fs = require('fs')
const path = require('path')
const getProjectRoot = require('./getProjectRoot')

const PLUGIN_NAME = 'EntrypointSizePlugin'
const BASELINE_FILE = 'scripts/webpack/entrypointSizes.json'
const BASELINE_PATH = path.join(getProjectRoot(), BASELINE_FILE)
const MAX_GROWTH_FRACTION = 0.2
const MIN_GROWTH_BYTES = 100_000
const UPDATE_INSTRUCTIONS = `rebuild with UPDATE_ENTRYPOINT_SIZES=true & commit ${BASELINE_FILE}`

const readBaselines = () =>
  fs.existsSync(BASELINE_PATH) ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')) : {}

const sortByKey = (object) =>
  Object.fromEntries(
    Object.entries(object).sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
  )

const formatSize = (bytes) =>
  `${(bytes / 1000).toLocaleString('en-US', {maximumFractionDigits: 1})} KB`

const formatChange = (size, baselineSize) => {
  const percentChange = ((size - baselineSize) / baselineSize) * 100
  return `${percentChange >= 0 ? '+' : ''}${percentChange.toFixed(1)}%`
}

const printTable = (title, rows) => {
  const columnWidths = rows[0].map((_, column) =>
    Math.max(...rows.map((row) => row[column].length))
  )
  const lines = rows.map((row) =>
    row
      .map((cell, column) =>
        column === 0 ? cell.padEnd(columnWidths[column]) : cell.padStart(columnWidths[column])
      )
      .join('  ')
  )
  console.log([title, ...lines].join('\n'))
}

class EntrypointSizePlugin {
  constructor(configName) {
    this.configName = configName
  }

  apply(compiler) {
    const {WebpackError} = compiler.webpack
    compiler.hooks.afterEmit.tap(PLUGIN_NAME, (compilation) => {
      const sizeByEntrypoint = sortByKey(
        Object.fromEntries(
          Array.from(compilation.entrypoints, ([name, entrypoint]) => [
            name,
            entrypoint
              .getFiles()
              .reduce((total, file) => total + compilation.getAsset(file).source.size(), 0)
          ])
        )
      )
      const baselines = readBaselines()
      const baselineSizeByEntrypoint = baselines[this.configName] ?? {}
      const rows = Object.entries(sizeByEntrypoint).map(([name, size]) => {
        const baselineSize = baselineSizeByEntrypoint[name]
        if (baselineSize === undefined) return [name, 'none', formatSize(size), '']
        return [name, formatSize(baselineSize), formatSize(size), formatChange(size, baselineSize)]
      })
      printTable(`Entrypoint sizes of ${this.configName}`, [
        ['entrypoint', 'baseline', 'current', 'change'],
        ...rows
      ])
      if (process.env.UPDATE_ENTRYPOINT_SIZES === 'true') {
        const updatedBaselines = sortByKey({...baselines, [this.configName]: sizeByEntrypoint})
        fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(updatedBaselines, null, 2)}\n`)
        return
      }
      Object.entries(sizeByEntrypoint).forEach(([name, size]) => {
        const baselineSize = baselineSizeByEntrypoint[name]
        if (baselineSize === undefined) {
          compilation.errors.push(
            new WebpackError(
              `${PLUGIN_NAME}: ${this.configName} entrypoint ${name} has no baseline size. To add one, ${UPDATE_INSTRUCTIONS}`
            )
          )
          return
        }
        const growth = size - baselineSize
        if (growth <= baselineSize * MAX_GROWTH_FRACTION || growth <= MIN_GROWTH_BYTES) return
        compilation.errors.push(
          new WebpackError(
            `${PLUGIN_NAME}: ${this.configName} entrypoint ${name} is ${formatSize(size)}, ${formatChange(size, baselineSize)} over its baseline of ${formatSize(baselineSize)}. If that growth is intended, ${UPDATE_INSTRUCTIONS}`
          )
        )
      })
    })
  }
}

module.exports = EntrypointSizePlugin
