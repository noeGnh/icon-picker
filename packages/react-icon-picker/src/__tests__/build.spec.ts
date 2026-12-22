// @vitest-environment node
import { resolve } from 'path'
import { build, type Rollup } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const root = resolve(import.meta.dirname, '../..')

describe('library build', () => {
  let chunks: Rollup.OutputChunk[]

  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'production')

    const result = await build({
      root,
      logLevel: 'silent',
      build: { write: false },
    })

    chunks = (result as Rollup.RollupOutput[])
      .flatMap(({ output }) => output)
      .filter((file) => file.type === 'chunk')
  }, 60_000)

  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it('emits the ESM and CommonJS bundles', () => {
    expect(chunks.map(({ fileName }) => fileName).sort()).toEqual([
      'index.cjs',
      'index.mjs',
    ])
  })

  it('leaves every React entry point to the host application', () => {
    for (const { fileName, imports, moduleIds } of chunks) {
      expect(imports, fileName).toContain('react/jsx-runtime')
      expect(
        moduleIds.filter((id) =>
          /[\\/]node_modules[\\/]react(-dom)?[\\/]/.test(id)
        ),
        fileName
      ).toEqual([])
    }
  })

  // A bundled CommonJS module that requires an external one makes the bundler
  // emit a `__require` shim, which throws in browsers.
  it('does not call require() from the ESM bundle', () => {
    const esm = chunks.find(({ fileName }) => fileName === 'index.mjs')

    expect(esm?.code).not.toMatch(/\b(__)?require\b/)
  })
})
