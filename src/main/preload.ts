import { contextBridge, ipcRenderer } from 'electron'
import type { CodexProgressEvent, WorkbenchBridge } from '../shared/types'

let codexRequestSequence = 0

const workbenchBridge: WorkbenchBridge = {
  deleteProject: id => ipcRenderer.invoke('workbench:delete-project', id),
  uploadImage: (...args) => ipcRenderer.invoke('workbench:upload-image', ...args),
  listProjects: () => ipcRenderer.invoke('workbench:list-projects'),
  importProjectFolder: (rootPath, startingStageId) => ipcRenderer.invoke('workbench:import-project-folder', rootPath, startingStageId),
  saveProject: (project) => ipcRenderer.invoke('workbench:save-project', project),
  pickProjectFolder: () => ipcRenderer.invoke('workbench:pick-project-folder'),
  pickAttachment: () => ipcRenderer.invoke('workbench:pick-attachment'),
  copyAttachment: (sourcePath, projectId, stageId, taskId) =>
    ipcRenderer.invoke('workbench:copy-attachment', sourcePath, projectId, stageId, taskId),
  readAttachment: (projectId, artifactId) => ipcRenderer.invoke('workbench:read-attachment', projectId, artifactId),
  runCodexTask: (input, onProgress) => {
    const requestId = `codex-${Date.now().toString(36)}-${codexRequestSequence++}`
    const listener = (_event: Electron.IpcRendererEvent, payload: { requestId: string; progress: CodexProgressEvent }) => {
      if (payload.requestId === requestId) {
        onProgress?.(payload.progress)
      }
    }
    ipcRenderer.on('workbench:codex-progress', listener)
    return ipcRenderer.invoke('workbench:run-codex-task', { ...input, requestId }).finally(() => {
      ipcRenderer.removeListener('workbench:codex-progress', listener)
    })
  },
}

contextBridge.exposeInMainWorld('workbench', workbenchBridge)

declare global {
  interface Window {
    workbench: typeof workbenchBridge
  }
}
