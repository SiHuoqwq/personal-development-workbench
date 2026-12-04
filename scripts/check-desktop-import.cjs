const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { once } = require('node:events')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

// Run the built application with a disposable profile. Only the folder choice is scripted.
async function checkImport(profile) {
  const { app, dialog } = require('electron')
  app.setPath('userData', profile)
  const projectFolder = path.join(profile, '导入测试')
  fs.mkdirSync(projectFolder)
  let picked = false
  dialog.showOpenDialog = async (options) => {
    assert.deepEqual(options.properties, ['openDirectory'])
    picked = true
    return { canceled: false, filePaths: [projectFolder] }
  }

  const created = once(app, 'browser-window-created')
  await import('../out/main/main.js')
  const [, win] = await created
  const contents = win.webContents
  contents.on('preload-error', (_event, script, err) => console.error(script, err.message))
  await once(contents, 'did-finish-load')
  assert.equal(await contents.executeJavaScript('typeof window.workbench?.pickProjectFolder'), 'function')
  assert.equal(await contents.executeJavaScript('typeof window.workbench?.runCodexTask'), 'function')
  assert.deepEqual(await contents.executeJavaScript('window.workbench.listProjects()'), [])

  await contents.executeJavaScript(`(async () => {
    async function waitFor(find) {
      for (let attempt = 0; attempt < 100; attempt++) {
        const value = find()
        if (value) return value
        await new Promise(resolve => setTimeout(resolve, 50))
      }
      throw new Error('Import UI did not reach the expected state')
    }
    function button(label) {
      return [...document.querySelectorAll('button')].find(el => el.textContent.trim() === label)
    }
    const importButton = await waitFor(() => button('导入已有项目'))
    importButton.click()
    const pickButton = await waitFor(() => button('选择项目文件夹'))
    pickButton.click()
    await waitFor(() => document.querySelector('h1')?.textContent === '导入测试')
  })()`)
  assert.equal(picked, true)
  for (const theme of ['day', 'night']) {
    const color = await contents.executeJavaScript(`(async () => {
      if (document.documentElement.dataset.theme !== '${theme}') {
        document.querySelector('.theme-toggle').click()
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
      }
      return getComputedStyle(document.querySelector('.signal-card__description')).color
    })()`)
    assert.equal(color, theme === 'day' ? 'rgb(52, 64, 84)' : 'rgb(181, 189, 205)')
  }
  const [project] = await contents.executeJavaScript('window.workbench.listProjects()')
  assert.equal(project.rootPath, await fs.promises.realpath(projectFolder))
  for (const width of [1120, 1280, 1440]) {
    win.setContentSize(width, 800)
    const layout = await contents.executeJavaScript(`(async () => {
      await new Promise(requestAnimationFrame)
      const right = element => element.getBoundingClientRect().right
      const timeline = document.querySelector('.timeline')
      timeline.scrollLeft = timeline.scrollWidth
      return {
        leftColumnRight: right(document.querySelector('.dashboard__primary')),
        sidebarLeft: document.querySelector('.dashboard__aside').getBoundingClientRect().left,
        timelineRight: right(timeline),
        taskButtonRight: right(document.querySelector('.task-form button')),
        lastStageRight: right(timeline.lastElementChild),
      }
    })()`)
    assert.ok(layout.leftColumnRight < layout.sidebarLeft, `Columns overlap at ${width}px`)
    assert.ok(layout.timelineRight <= layout.leftColumnRight + 1, `Timeline overflows at ${width}px`)
    assert.ok(layout.taskButtonRight <= layout.leftColumnRight + 1, `Task button overflows at ${width}px`)
    assert.ok(layout.lastStageRight <= layout.timelineRight + 1, `Last stage is unreachable at ${width}px`)
  }
  console.log('Desktop import and dashboard layout passed')
  const managedImages = await contents.executeJavaScript(`(async () => {
    async function wait(find) {
      for (let i = 0; i < 120; i++) {
        const result = await find()
        if (result) return result
        await new Promise(resolve => setTimeout(resolve, 30))
      }
      throw Error('Timed out: ' + find)
    }
    async function click(label, scope = document) {
      const button = await wait(() => [...scope.querySelectorAll('button')].find(b => b.textContent.trim() === label && !b.disabled))
      button.click()
    }
    await click('添加简介')
    const input = document.querySelector('.project-intro textarea')
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,'用于记录收工前的下一步')
    input.dispatchEvent(new Event('input',{bubbles:true}))
    await click('保存简介')
    await wait(() => document.querySelector('.project-intro p')?.textContent === '用于记录收工前的下一步')
    const canvas = document.createElement('canvas')
    const blob = await new Promise(resolve => canvas.toBlob(resolve))
    for (const [i,zone] of [...document.querySelectorAll('.image-drop-zone')].entries()) {
      const transfer = new DataTransfer()
      transfer.items.add(new File([blob], 'evidence.png', {type:'image/png'}))
      zone.dispatchEvent(i ? new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true}) : new DragEvent('drop',{dataTransfer:transfer,bubbles:true}))
      await wait(() => zone.closest('form').querySelector('img')?.naturalWidth)
    }
    const [item] = await window.workbench.listProjects()
    const panel = document.querySelector('.validation-panel')
    await click('移除图片',panel)
    await click('确认删除',panel)
    await wait(async () => (await window.workbench.listProjects())[0].artifacts.length === 1)
    await click('删除项目')
    await click('确认删除',document.querySelector('.sidebar'))
    await wait(() => document.querySelector('.empty-state'))
    return item.artifacts.map(a=>a.localPath)
  })()`)
  assert.equal(managedImages.length, 2)
  assert.ok(managedImages.every(file => !fs.existsSync(file)))
  assert.ok(fs.existsSync(projectFolder))
  assert.deepEqual(await contents.executeJavaScript('window.workbench.listProjects()'), [])
  console.log('Description, drop and paste previews, attachment cleanup and project removal passed')
}

if (process.versions.electron) {
  const { app } = require('electron')
  checkImport(process.argv[2]).then(() => app.exit(0), error => {
    console.error(error)
    app.exit(1)
  })
} else {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'workbench-import-'))
  try {
    const result = spawnSync(require('electron'), [__filename, profile], {
      timeout: 30000,
      stdio: 'inherit',
    })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
  } finally {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
