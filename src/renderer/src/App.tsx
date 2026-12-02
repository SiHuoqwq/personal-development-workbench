import { useEffect, useMemo, useState } from 'react'
import type {
  AddTaskInput,
  AiActivityInput,
  ArtifactRecord,
  FeedbackInput,
  ProjectImportResult,
  ProjectRecord,
  ValidationInput,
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
  pauseProject,
  recordAiActivity,
  resumeProject,
} from '../../shared/project-state'
import ActivityPanel from './components/ActivityPanel'
import FeedbackPanel from './components/FeedbackPanel'
import ImportProjectDialog from './components/ImportProjectDialog'
import ProjectHeader from './components/ProjectHeader'
import ProjectSidebar from './components/ProjectSidebar'
import StageDetail from './components/StageDetail'
import ValidationPanel from './components/ValidationPanel'
import WorkflowTimeline from './components/WorkflowTimeline'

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
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [selectedStageId, setSelectedStageId] = useState<WorkflowStageId | null>(null)
  const [loading, setLoading] = useState(true)
  const [importOpen, setImportOpen] = useState(false)
  const [importBusy, setImportBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  )

  useEffect(() => {
    const bridge = getBridge()
    if (!bridge) {
      setLoading(false)
      return
    }
    void bridge.listProjects()
      .then((loadedProjects) => {
        setProjects(loadedProjects)
        if (loadedProjects[0]) {
          setSelectedProjectId(loadedProjects[0].id)
          setSelectedStageId(loadedProjects[0].currentStageId)
        }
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

  async function applyProjectUpdate(updater: (project: ProjectRecord) => ProjectRecord) {
    if (!selectedProject) {
      return
    }
    try {
      await persistProject(updater(selectedProject))
      setError(null)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : '更新项目失败')
    }
  }

  async function handleAttachArtifact(stageId: WorkflowStageId, taskId: string | null): Promise<ArtifactRecord | null> {
    const bridge = getBridge()
    if (!bridge || !selectedProject) {
      setError('当前窗口没有连接本地文件系统')
      return null
    }
    const sourcePath = await bridge.pickAttachment()
    if (!sourcePath) {
      return null
    }
    const artifact = await bridge.copyAttachment(
      sourcePath,
      selectedProject.id,
      stageId,
      taskId,
    )
    await persistProject(addArtifact(selectedProject, artifact))
    setError(null)
    return artifact
  }

  function handleSelectProject(projectId: string) {
    const project = projects.find((candidate) => candidate.id === projectId)
    setSelectedProjectId(projectId)
    setSelectedStageId(project?.currentStageId ?? null)
  }

  async function handlePickFolder() {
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
      const result: ProjectImportResult = await bridge.importProjectFolder(rootPath)
      setProjects((current) => replaceProject(current, result.project))
      setSelectedProjectId(result.project.id)
      setSelectedStageId(result.project.currentStageId)
      setImportOpen(false)
      setError(null)
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : '导入项目失败')
    } finally {
      setImportBusy(false)
    }
  }

  if (loading) {
    return <main className="loading-state">正在恢复工作区…</main>
  }

  if (!selectedProject) {
    return (
      <main className="app-shell">
        <section className="empty-state" aria-labelledby="workbench-title">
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
        <ImportProjectDialog open={importOpen} busy={importBusy} onClose={() => setImportOpen(false)} onPickFolder={() => void handlePickFolder()} />
      </main>
    )
  }

  const activeStageId = selectedStageId ?? selectedProject.currentStageId

  return (
    <div className="workbench-shell">
      <ProjectSidebar
        projects={projects}
        selectedProjectId={selectedProject.id}
        onSelectProject={handleSelectProject}
        onImport={() => setImportOpen(true)}
      />
      <main className="dashboard">
        <ProjectHeader
          project={selectedProject}
          onPause={() => void applyProjectUpdate((project) => pauseProject(project, '等待下一次工作'))}
          onResume={() => void applyProjectUpdate((project) => resumeProject(project))}
        />
        {error && <div className="error-banner">{error}</div>}
        <div className="dashboard__grid">
          <div className="dashboard__primary">
            <WorkflowTimeline project={selectedProject} selectedStageId={activeStageId} onSelectStage={setSelectedStageId} />
            <StageDetail
              project={selectedProject}
              stageId={activeStageId}
              onAddTask={(input: AddTaskInput) => void applyProjectUpdate((project) => addTask(project, input))}
              onActivateTask={(taskId) => void applyProjectUpdate((project) => activateTask(project, taskId))}
              onCompleteTask={(taskId, note) => void applyProjectUpdate((project) => completeTask(project, taskId, note))}
              onConfirmStage={(note) => void applyProjectUpdate((project) => confirmStage(project, activeStageId, note))}
              onAdvanceStage={() => void applyProjectUpdate((project) => advanceStage(project, activeStageId))}
            />
            <ActivityPanel
              project={selectedProject}
              stageId={activeStageId}
              onRecord={(input: AiActivityInput) => void applyProjectUpdate((project) => recordAiActivity(project, input))}
              onSelectStage={setSelectedStageId}
              onCorrectHistory={(entryId, summary) => void applyProjectUpdate((project) => correctHistoryEntry(project, entryId, summary))}
            />
            <FeedbackPanel
              project={selectedProject}
              stageId={activeStageId}
              onAdd={(input: FeedbackInput) => void applyProjectUpdate((project) => addFeedback(project, input))}
              onAttach={handleAttachArtifact}
            />
            <ValidationPanel
              project={selectedProject}
              stageId={activeStageId}
              onAdd={(input: ValidationInput) => void applyProjectUpdate((project) => addValidation(project, input))}
              onAttach={handleAttachArtifact}
            />
          </div>
          <aside className="dashboard__aside">
            <section className="resume-card panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">RESUME POINT</p>
                  <h2>继续工作</h2>
                </div>
                <span className="resume-card__pulse" aria-hidden="true" />
              </div>
              <div className="resume-card__action">
                <span>下一步动作</span>
                <strong>{selectedProject.resumeSnapshot.nextAction}</strong>
              </div>
              <div className="resume-card__rows">
                <div><span>当前阶段</span><strong>{selectedProject.resumeSnapshot.currentStage}</strong></div>
                <div><span>等待</span><strong>{selectedProject.resumeSnapshot.waitingFor}</strong></div>
                <div><span>最近验证</span><strong>{selectedProject.resumeSnapshot.recentValidation ?? '尚未记录'}</strong></div>
              </div>
            </section>
            <section className="signal-card panel">
              <p className="eyebrow">WORKFLOW SIGNALS</p>
              <p>AI 工作记录、实际使用反馈和验证结果都按阶段保存，下一次打开项目时可以从同一个上下文继续。</p>
              <div className="signal-card__stats">
                <span><strong>{selectedProject.activities.length}</strong> 次 AI 工作</span>
                <span><strong>{selectedProject.feedback.length}</strong> 条反馈</span>
                <span><strong>{selectedProject.validations.length}</strong> 次验证</span>
              </div>
            </section>
          </aside>
        </div>
      </main>
      <ImportProjectDialog open={importOpen} busy={importBusy} onClose={() => setImportOpen(false)} onPickFolder={() => void handlePickFolder()} />
    </div>
  )
}
