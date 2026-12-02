import { contextBridge } from 'electron'

const workbenchBridge = {
  listProjects: async () => [],
  importProjectFolder: async (_rootPath: string) => null,
  saveProject: async (_project: unknown) => undefined,
  pickProjectFolder: async () => null,
  pickAttachment: async () => null,
  copyAttachment: async (_sourcePath: string, _projectId: string) => null,
}

contextBridge.exposeInMainWorld('workbench', workbenchBridge)

declare global {
  interface Window {
    workbench: typeof workbenchBridge
  }
}
