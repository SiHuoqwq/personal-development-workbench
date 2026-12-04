import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFeedback, addTask, addValidation, activateTask, recordAiActivity } from '../../shared/project-state'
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
    project = recordAiActivity(project, {
      source: 'external',
      tool: 'Codex',
      skills: ['writing-plans'],
      stageId: 'problem-definition',
      taskId: project.tasks[0].id,
      goal: '整理恢复流程',
      result: '已记录恢复上下文',
    })
    project = addFeedback(project, {
      stageId: 'problem-definition',
      taskId: project.tasks[0].id,
      summary: '需要显示最近活动',
      reproductionSteps: '重新打开项目',
      expectedResult: '看到上次进度',
    })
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
    expect(screen.getByText('项目历史')).toBeInTheDocument()
    expect(screen.queryByText('记录 AI 工作：Codex')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /项目历史/ }))
    expect(screen.getByText('记录 AI 工作：Codex')).toBeInTheDocument()
    expect(screen.getByText('提交反馈：需要显示最近活动')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    expect(screen.getByText('项目导入')).toBeInTheDocument()
  })
})
