import { contextBridge, ipcRenderer } from 'electron'
import type { WorkbenchBridge } from '../shared/types'

const workbenchBridge: WorkbenchBridge = {
  listProjects: () => ipcRenderer.invoke('workbench:list-projects'),
  importProjectFolder: (rootPath) => ipcRenderer.invoke('workbench:import-project-folder', rootPath),
  saveProject: (project) => ipcRenderer.invoke('workbench:save-project', project),
  pickProjectFolder: () => ipcRenderer.invoke('workbench:pick-project-folder'),
  pickAttachment: () => ipcRenderer.invoke('workbench:pick-attachment'),
  copyAttachment: (sourcePath, projectId, stageId, taskId) =>
    ipcRenderer.invoke('workbench:copy-attachment', sourcePath, projectId, stageId, taskId),
}

contextBridge.exposeInMainWorld('workbench', workbenchBridge)

declare global {
  interface Window {
    workbench: typeof workbenchBridge
  }
}
