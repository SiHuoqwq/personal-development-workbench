import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'node:path'
import type { ProjectRecord, WorkflowStageId } from '../shared/types'
import { copyAttachment } from './attachment-store'
import { importProjectFolder } from './project-import'
import { ProjectStore } from './project-store'

function createProjectStore(): ProjectStore {
  return new ProjectStore(join(app.getPath('userData'), 'workbench.json'))
}

function registerIpcHandlers() {
  ipcMain.handle('workbench:list-projects', async () => {
    const data = await createProjectStore().load()
    return data.projects
  })

  ipcMain.handle('workbench:import-project-folder', async (_event, rootPath: string) => {
    const store = createProjectStore()
    const result = await importProjectFolder(rootPath, await store.load())
    const project = await store.upsertProject(result.project)
    return { project, created: result.created && project.id === result.project.id }
  })

  ipcMain.handle('workbench:save-project', async (_event, project: ProjectRecord) => {
    await createProjectStore().upsertProject(project)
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
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b1118',
    webPreferences: {
      preload: join(__dirname, '../preload/preload.mjs'),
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
