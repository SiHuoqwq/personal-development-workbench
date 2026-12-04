import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'node:path'
import type { ProjectRecord, WorkflowStageId } from '../shared/types'
import { copyAttachment, storeImage } from './attachment-store'
import { readAttachment } from './attachment-preview'
import { runCodexTask } from './codex-runner'
import { importProjectFolder } from './project-import'
import { ProjectStore } from './project-store'

function createProjectStore(): ProjectStore {
  return new ProjectStore(join(app.getPath('userData'), 'workbench.json'))
}

function registerIpcHandlers() {
  ipcMain.handle('workbench:delete-project', (_event, id: string) => createProjectStore().deleteProject(id))
  ipcMain.handle('workbench:upload-image', (_event, projectId, stageId, taskId, name, type, bytes) =>
    storeImage(join(app.getPath('userData'), 'attachments'), projectId, stageId, taskId, name, type, bytes))
  ipcMain.handle('workbench:list-projects', async () => {
    const data = await createProjectStore().load()
    return data.projects
  })

  ipcMain.handle('workbench:import-project-folder', async (_event, rootPath: string, startingStageId?: WorkflowStageId) => {
    const store = createProjectStore()
    const result = await importProjectFolder(rootPath, await store.load(), startingStageId)
    const project = await store.upsertProject(result.project)
    return { project, created: result.created && project.id === result.project.id }
  })

  ipcMain.handle('workbench:save-project', async (_event, project: ProjectRecord) => {
    await createProjectStore().upsertProject(project, true)
    return project
  })

  ipcMain.handle('workbench:pick-project-folder', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    return result.canceled ? null : result.filePaths[0] ?? null
  })

  ipcMain.handle('workbench:pick-attachment', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    })
    return result.canceled ? null : result.filePaths[0] ?? null
  })

  ipcMain.handle(
    'workbench:copy-attachment',
    async (
      _event,
      sourcePath: string,
      projectId: string,
      stageId?: WorkflowStageId | null,
      taskId?: string | null,
    ) =>
      copyAttachment(
        sourcePath,
        projectId,
        join(app.getPath('userData'), 'attachments'),
        stageId ?? null,
        taskId ?? null,
      ),
  )

  ipcMain.handle('workbench:read-attachment', async (_event, projectId: string, artifactId: string) => {
    const store = createProjectStore()
    const data = await store.load()
    const project = data.projects.find((candidate) => candidate.id === projectId)
    if (!project) {
      throw new Error('Project does not exist')
    }
    return readAttachment(project, artifactId, join(app.getPath('userData'), 'attachments'))
  })

  ipcMain.handle('workbench:run-codex-task', async (event, input) => runCodexTask(input, (progress) => {
    if (!event.sender.isDestroyed()) {
      event.sender.send('workbench:codex-progress', { requestId: input.requestId, progress })
    }
  }))
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b1118',
    webPreferences: {
      preload: join(__dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
