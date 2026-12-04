import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  AddTaskInput,
  AiActivityInput,
  ArtifactRecord,
  FeedbackInput,
  ProjectImportResult,
  ProjectRecord,
  ValidationInput,
  CodexTaskResult,
  CodexProgressEvent,
  WorkbenchBridge,
  WorkflowStageId,
} from '../../shared/types'
import {
  addArtifact,
  addFeedback,
  activateTask,
  addTask,
  advanceStage,
  addValidation,
  completeTask,
  confirmStage,
  correctHistoryEntry,
  createResumeSnapshot,
  pauseProject,
  recordAiActivity,
  resumeProject,
  updateFeedbackModification,
} from '../../shared/project-state'
import ActivityPanel from './components/ActivityPanel'
import FeedbackPanel from './components/FeedbackPanel'
import ImportProjectDialog from './components/ImportProjectDialog'
import ProjectHeader from './components/ProjectHeader'
import ProjectSidebar from './components/ProjectSidebar'
import StageDetail from './components/StageDetail'
import ValidationPanel from './components/ValidationPanel'
import WorkflowTimeline from './components/WorkflowTimeline'
import ResumePanel from './components/ResumePanel'
import StageDecision from './components/StageDecision'
import CodexTaskPanel from './components/CodexTaskPanel'
import CustomStagePanel from './components/CustomStagePanel'
import { completeDelivery, startNewIteration } from '../../shared/workflow-actions'
import { applyCodexWorkbenchUpdate } from '../../shared/codex-workbench'

import { removeRecord, type RecordList } from '../../shared/remove-record'

type Theme = 'night' | 'day'

function getBridge(): WorkbenchBridge | null {
  return (window as Window & { workbench?: WorkbenchBridge }).workbench ?? null
}

function replaceProject(projects: ProjectRecord[], nextProject: ProjectRecord): ProjectRecord[] {
  const existing = projects.some((project) => project.id === nextProject.id)
  return existing
    ? projects.map((project) => project.id === nextProject.id ? nextProject : project)
    : [...projects, nextProject]
}

export default function App() {
  const writes = useRef(Promise.resolve())
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [selectedStageId, setSelectedStageId] = useState<WorkflowStageId | null>(null)
  const [loading, setLoading] = useState(true)
  const [importOpen, setImportOpen] = useState(false)
  const [importBusy, setImportBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = window.localStorage.getItem('workbench-theme')
    return saved === 'night' ? 'night' : 'day'
  })

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('workbench-theme', theme)
  }, [theme])

  useEffect(() => {
    if (selectedProjectId) window.localStorage.setItem('workbench-project', selectedProjectId)
  }, [selectedProjectId])

  useEffect(() => {
    const bridge = getBridge()
    if (!bridge) {
      setLoading(false)
      return
    }
    void bridge.listProjects()
      .then((loadedProjects) => {
        setProjects(loadedProjects.map(project => ({ ...project, resumeSnapshot: createResumeSnapshot(project) })))
        const previous = window.localStorage.getItem('workbench-project')
        const latest = loadedProjects.reduce<ProjectRecord | undefined>((best, project) =>
          !best || project.updatedAt > best.updatedAt ? project : best, undefined)
        setSelectedProjectId((loadedProjects.find(project => project.id === previous) ?? latest)?.id ?? null)
      })
      .catch(() => setError('无法读取本地工作台数据'))
      .finally(() => setLoading(false))
  }, [])

  async function persistProject(nextProject: ProjectRecord) {
    const bridge = getBridge()
    if (bridge) {
      await bridge.saveProject(nextProject)
    }
    setProjects((current) => replaceProject(current, nextProject))
  }

  async function applyProjectUpdate(updater: (project: ProjectRecord) => ProjectRecord): Promise<boolean> {
    if (!selectedProject) {
      return false
    }
    try {
      const save = writes.current.then(async () => {
        const bridge = getBridge()
        const latest = bridge ? (await bridge.listProjects()).find(p => p.id === selectedProject.id) : selectedProject
        if (!latest) throw new Error('项目已从工作台删除')
        await persistProject(updater(latest))
      })
      writes.current = save.catch(() => {})
      await save
      setError(null)
      return true
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : '更新项目失败')
      return false
    }
  }

  async function handleAttachArtifact(draftFor: 'feedback' | 'validation', stageId: WorkflowStageId, taskId: string | null, file?: File): Promise<ArtifactRecord | null> {
    const bridge = getBridge()
    if (!bridge || !selectedProject) {
      setError('当前窗口没有连接本地文件系统')
      return null
    }
    let artifact: ArtifactRecord
    if (file) {
      if (!bridge.uploadImage) throw new Error('请重启工作台以启用图片上传')
      artifact = await bridge.uploadImage(selectedProject.id, stageId, taskId, file.name, file.type, new Uint8Array(await file.arrayBuffer()))
    } else {
      const path = await bridge.pickAttachment()
      if (!path) return null
      artifact = await bridge.copyAttachment(path, selectedProject.id, stageId, taskId)
    }
    artifact.draftFor = draftFor
    if (!await applyProjectUpdate(current => addArtifact(current, artifact))) throw new Error('保存截图失败')
    return artifact
  }

  function deleteRecord(list: RecordList, id: string) {
    return applyProjectUpdate(project => removeRecord(project, list, id))
  }

  async function deleteProject(id: string) {
    try {
      const bridge = getBridge()
      if (!bridge?.deleteProject) throw new Error('请重启工作台以启用项目删除')
      await writes.current
      await bridge.deleteProject(id)
      const remaining = await bridge.listProjects()
      setProjects(remaining)
      setSelectedProjectId(current => current === id ? remaining[0]?.id ?? null : current)
      setSelectedStageId(null)
      setError(null)
      return true
    } catch (error) {
      setError(error instanceof Error ? error.message : '删除失败')
      return false
    }
  }

  function handleSelectProject(projectId: string) {
    setSelectedProjectId(projectId)
    setSelectedStageId(null)
  }

  async function handlePickFolder(startingStageId?: WorkflowStageId) {
    const bridge = getBridge()
    if (!bridge) {
      setError('当前窗口没有连接本地文件系统')
      return
    }
    setImportBusy(true)
    try {
      const rootPath = await bridge.pickProjectFolder()
      if (!rootPath) {
        return
      }
      const result: ProjectImportResult = await bridge.importProjectFolder(rootPath, startingStageId)
      setProjects((current) => replaceProject(current, result.project))
      setSelectedProjectId(result.project.id)
      setSelectedStageId(null)
      setImportOpen(false)
      setError(null)
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : '导入项目失败')
    } finally {
      setImportBusy(false)
    }
  }

  async function handleRunCodex(prompt: string, skills: string[], mode: 'plan' | 'develop', onProgress: (event: CodexProgressEvent) => void): Promise<CodexTaskResult | null> {
    const bridge = getBridge()
    const runCodexTask = bridge?.runCodexTask
    if (!runCodexTask || !selectedProject) {
      setError('当前窗口没有连接 Codex')
      return null
    }
    try {
      const taskId = selectedProject.currentTaskId
      const result = await runCodexTask({
        projectId: selectedProject.id,
        projectRoot: selectedProject.rootPath,
        stageId: activeStageId,
        taskId,
        prompt,
        skills,
        threadId: selectedProject.codexThreadId,
        mode,
      }, onProgress)
      const saved = await applyProjectUpdate(current => result.structured
        ? mode === 'develop'
          ? applyCodexWorkbenchUpdate({ ...current, codexThreadId: result.threadId }, activeStageId, result.structured, 'Codex', skills)
          : recordAiActivity({ ...current, codexThreadId: result.threadId }, {
              source: 'workbench',
              tool: 'Codex',
              skills,
              stageId: activeStageId,
              taskId,
              goal: prompt,
              result: result.structured.summary,
              nextAction: result.structured.nextAction,
            })
        : recordAiActivity({ ...current, codexThreadId: result.threadId }, {
            source: 'workbench',
            tool: 'Codex',
            skills,
            stageId: activeStageId,
            taskId,
            goal: prompt,
            result: result.response,
            nextAction: undefined,
          }))
      if (!saved) return null
      setError(null)
      return result
    } catch (runError) {
      const message = runError instanceof Error ? runError.message : 'Codex 运行失败'
      setError(message.includes('No handler registered')
        ? '当前窗口仍在运行旧版本，请完全退出工作台后重新启动。'
        : message)
      return null
    }
  }

  if (loading) {
    return <main className="loading-state">正在恢复工作区…</main>
  }

  if (!selectedProject) {
    return (
      <main className="app-shell">
        <section className="empty-state" aria-labelledby="workbench-title">
          <div className="empty-state__toolbar">
            <button className="theme-toggle button button--quiet" type="button" onClick={() => setTheme((current) => current === 'night' ? 'day' : 'night')}>
              <span aria-hidden="true">{theme === 'night' ? '☼' : '◐'}</span>
              {theme === 'night' ? '夜间' : '白天'}
            </button>
          </div>
          <div className="brand-mark" aria-hidden="true">W</div>
          <p className="eyebrow">LOCAL DEVELOPMENT CONTROL ROOM</p>
          <h1 id="workbench-title">个人开发工作台</h1>
          <p className="empty-state__description">
            把问题、方案、任务、AI 工作、反馈和验证串成一条可以随时恢复的开发流程。
          </p>
          <button className="primary-button" type="button" onClick={() => setImportOpen(true)}>
            导入已有项目
          </button>
          <p className="empty-state__hint">从一个真实的本地项目文件夹开始。</p>
          {error && <p className="error-text">{error}</p>}
        </section>
        <ImportProjectDialog open={importOpen} busy={importBusy} onClose={() => setImportOpen(false)} onPickFolder={(stageId) => void handlePickFolder(stageId)} />
      </main>
    )
  }

  const activeStageId = selectedStageId ?? selectedProject.currentStageId
  function selectStage(id: WorkflowStageId) {
    setSelectedStageId(id === selectedProject?.currentStageId ? null : id)
  }

  return (
    <div className="workbench-shell">
      {error && (
        <div className="error-toast" role="alert">
          <span>{error}</span>
          <button type="button" aria-label="关闭错误提示" onClick={() => setError(null)}>×</button>
        </div>
      )}
      <ProjectSidebar
        projects={projects}
        selectedProjectId={selectedProject.id}
        onDelete={deleteProject}
        onSelectProject={handleSelectProject}
        onImport={() => setImportOpen(true)}
      />
      <main className="dashboard">
        <ProjectHeader
          key={selectedProject.id}
          onSaveDescription={description => applyProjectUpdate(project => ({ ...project, description, updatedAt: new Date().toISOString() }))}
          project={selectedProject}
          onPause={() => void applyProjectUpdate((project) => pauseProject(project, '等待下一次工作'))}
          onResume={() => void applyProjectUpdate((project) => resumeProject(project))}
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === 'night' ? 'day' : 'night')}
        />
        <div className="dashboard__grid">
          <div className="dashboard__primary">
            <WorkflowTimeline project={selectedProject} selectedStageId={activeStageId} onSelectStage={selectStage} />
            <StageDecision project={selectedProject} stageId={activeStageId} onUpdate={applyProjectUpdate} />
            <StageDetail
              key={`stage:${selectedProject.id}:${activeStageId}`}
              project={selectedProject}
              stageId={activeStageId}
              onAddTask={(input: AddTaskInput) => void applyProjectUpdate((project) => addTask(project, input))}
              onDeleteTask={id => deleteRecord('tasks', id)}
              onActivateTask={(taskId) => void applyProjectUpdate((project) => activateTask(project, taskId))}
              onCompleteTask={(taskId, note) => void applyProjectUpdate((project) => completeTask(project, taskId, note))}
              onConfirmStage={(note) => void applyProjectUpdate((project) => confirmStage(project, activeStageId, note))}
              onAdvanceStage={() => void applyProjectUpdate((project) => advanceStage(project, activeStageId))}
              onUpdate={applyProjectUpdate}
              onCompleteDelivery={() => void applyProjectUpdate((project) => completeDelivery(project))}
              onStartNewIteration={() => void applyProjectUpdate((project) => startNewIteration(project))}
            />
            <CodexTaskPanel
              project={selectedProject}
              stageId={activeStageId}
              onRun={handleRunCodex}
              onAddTask={(input) => void applyProjectUpdate((project) => addTask(project, input))}
            />
            <ActivityPanel
              key={`activity:${selectedProject.id}:${activeStageId}`}
              project={selectedProject}
              stageId={activeStageId}
              onDelete={id => deleteRecord('activities', id)}
              onRecord={(input: AiActivityInput) => void applyProjectUpdate((project) => recordAiActivity(project, input))}
              onSelectStage={selectStage}
              onCorrectHistory={(entryId, summary) => void applyProjectUpdate((project) => correctHistoryEntry(project, entryId, summary))}
            />
            <FeedbackPanel
              key={`feedback:${selectedProject.id}:${activeStageId}`}
              onDelete={id => deleteRecord('feedback', id)}
              onDeleteImage={id => deleteRecord('artifacts', id)}
              project={selectedProject}
              stageId={activeStageId}
              onAdd={(input: FeedbackInput) => void applyProjectUpdate((project) => addFeedback(project, input))}
              onAttach={(stage, task, file) => handleAttachArtifact('feedback', stage, task, file)}
              readAttachment={getBridge()?.readAttachment}
              onSaveModification={(feedbackId, note) => applyProjectUpdate((project) => updateFeedbackModification(project, feedbackId, note))}
            />
            <ValidationPanel
              key={`validation:${selectedProject.id}:${activeStageId}`}
              onDelete={id => deleteRecord('validations', id)}
              onDeleteImage={id => deleteRecord('artifacts', id)}
              project={selectedProject}
              stageId={activeStageId}
              onAdd={(input: ValidationInput) => void applyProjectUpdate((project) => addValidation(project, input))}
              onAttach={(stage, task, file) => handleAttachArtifact('validation', stage, task, file)}
              readAttachment={getBridge()?.readAttachment}
            />
          </div>
          <aside className="dashboard__aside">
            <ResumePanel project={selectedProject} stageId={selectedProject.currentStageId} onUpdate={applyProjectUpdate} onContinue={() => setSelectedStageId(null)} />
            <section className="signal-card panel">
              <p className="eyebrow">WORKFLOW SIGNALS</p>
              <p className="signal-card__description">AI 工作记录、实际使用反馈和验证结果都按阶段保存，下一次打开项目时可以从同一个上下文继续。</p>
              <div className="signal-card__stats">
                <span><strong>{selectedProject.activities.length}</strong> 次 AI 工作</span>
                <span><strong>{selectedProject.feedback.length}</strong> 条反馈</span>
                <span><strong>{selectedProject.validations.length}</strong> 次验证</span>
              </div>
            </section>
            <CustomStagePanel project={selectedProject} onUpdate={applyProjectUpdate} />
          </aside>
        </div>
      </main>
      <ImportProjectDialog open={importOpen} busy={importBusy} onClose={() => setImportOpen(false)} onPickFolder={(stageId) => void handlePickFolder(stageId)} />
    </div>
  )
}
