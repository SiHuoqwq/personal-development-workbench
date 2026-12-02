import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addTask, addValidation, activateTask } from '../../shared/project-state'
import { createProjectRecord } from '../../shared/workflow'
import type { WorkbenchBridge } from '../../shared/types'
import App from './App'

function installBridge(projects: Awaited<ReturnType<WorkbenchBridge['listProjects']>>) {
  const bridge: WorkbenchBridge = {
    listProjects: vi.fn().mockResolvedValue(projects),
    importProjectFolder: vi.fn(),
    saveProject: vi.fn().mockImplementation(async (project) => project),
    pickProjectFolder: vi.fn(),
    pickAttachment: vi.fn(),
    copyAttachment: vi.fn(),
  }
  Object.defineProperty(window, 'workbench', { configurable: true, value: bridge })
}

afterEach(() => {
  Reflect.deleteProperty(window, 'workbench')
})

describe('workbench shell', () => {
  it('shows the workbench name and import action when no projects exist', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: '个人开发工作台' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '导入已有项目' })).toBeInTheDocument()
  })

  it('shows recovery information for a persisted project', async () => {
    let project = createProjectRecord('p-1', '示例项目', 'C:\\Projects\\Demo')
    project = addTask(project, {
      title: '恢复工作台',
      stageId: 'problem-definition',
      completionCriteria: '显示当前上下文和下一步',
    })
    project = activateTask(project, project.tasks[0].id)
    project = addValidation(project, {
      stageId: 'problem-definition',
      taskId: project.tasks[0].id,
      result: 'passed',
      notes: '页面已恢复',
    })
    installBridge([project])

    render(<App />)

    await waitFor(() => expect(screen.getByRole('heading', { name: '示例项目' })).toBeInTheDocument())
    expect(screen.getAllByText('当前阶段').length).toBeGreaterThan(0)
    expect(screen.getAllByText('问题定义').length).toBeGreaterThan(0)
    expect(screen.getAllByText('恢复工作台').length).toBeGreaterThan(0)
    expect(screen.getAllByText('显示当前上下文和下一步').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/页面已恢复/).length).toBeGreaterThan(0)
  })
})
