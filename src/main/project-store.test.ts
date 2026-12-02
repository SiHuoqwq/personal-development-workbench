import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ProjectStore } from './project-store'

describe('ProjectStore', () => {
  it('saves and loads workbench data across store instances', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'workbench-store-'))
    const filePath = join(directory, 'workbench.json')

    try {
      const store = new ProjectStore(filePath)
      const data = { projects: [] }

      await store.save(data)
      const loaded = await new ProjectStore(filePath).load()

      expect(loaded).toEqual(data)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
