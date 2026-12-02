import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { recordAiActivity } from '../../../shared/project-state'
import { createProjectRecord } from '../../../shared/workflow'
import type { ProjectRecord } from '../../../shared/types'
import ActivityPanel from './ActivityPanel'

function makeProject(): ProjectRecord {
  let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
  project = recordAiActivity(project, {
    source: 'external',
    tool: 'Codex',
    skills: ['brainstorming', 'writing-plans'],
    stageId: 'implementation',
    goal: '完成工作流看板',
    result: '已完成看板基础界面',
    files: ['src/renderer/src/App.tsx'],
    nextAction: '记录实际使用反馈',
  })
  return project
}

describe('activity and validation panels', () => {
  it('shows recorded AI tools and opens the external activity form', () => {
    render(
      <ActivityPanel
        project={makeProject()}
        stageId="implementation"
        onRecord={vi.fn()}
        onSelectStage={vi.fn()}
        onCorrectHistory={vi.fn()}
      />,
    )

    expect(screen.getAllByText('Codex').length).toBeGreaterThan(0)
    expect(screen.getByText('brainstorming')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '记录 AI 工作' }))
    expect(screen.getByRole('dialog', { name: '记录 AI 工作' })).toBeInTheDocument()
    expect(screen.getByLabelText('AI 工具')).toHaveValue('Codex')
  })
})
