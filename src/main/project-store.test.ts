import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ProjectStore } from './project-store'
import { createProjectRecord } from '../shared/workflow'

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

  it('serializes concurrent upserts and keeps one identity for one folder', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'workbench-concurrent-store-'))
    const filePath = join(directory, 'workbench.json')

    try {
      const store = new ProjectStore(filePath)
      const first = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
      const second = createProjectRecord('p-2', 'Demo copy', 'c:\\projects\\demo\\')

      const results = await Promise.all([store.upsertProject(first), store.upsertProject(second)])
      const loaded = await store.load()

      expect(loaded.projects).toHaveLength(1)
      expect(results[1].id).toBe(results[0].id)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
