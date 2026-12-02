import type { ProjectRecord } from '../../../shared/types'

interface ProjectSidebarProps {
  projects: ProjectRecord[]
  selectedProjectId: string | null
  onSelectProject: (projectId: string) => void
  onImport: () => void
}

export default function ProjectSidebar({
  projects,
  selectedProjectId,
  onSelectProject,
  onImport,
}: ProjectSidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="brand-mark brand-mark--small" aria-hidden="true">W</div>
        <div>
          <p className="sidebar__overline">WORKBENCH / 01</p>
          <strong>个人开发工作台</strong>
        </div>
      </div>

      <div className="sidebar__section-heading">
        <span>项目</span>
        <span className="muted-count">{projects.length.toString().padStart(2, '0')}</span>
      </div>

      <div className="project-list">
        {projects.map((project) => (
          <button
            className={`project-list__item ${selectedProjectId === project.id ? 'project-list__item--active' : ''}`}
            key={project.id}
            type="button"
            onClick={() => onSelectProject(project.id)}
          >
            <span className="project-list__indicator" aria-hidden="true" />
            <span className="project-list__content">
              <strong>{project.name}</strong>
              <small>{project.resumeSnapshot.currentStage}</small>
            </span>
          </button>
        ))}
      </div>

      <button className="sidebar__import" type="button" onClick={onImport}>
        <span aria-hidden="true">＋</span>
        导入已有项目
      </button>

      <div className="sidebar__footer">
        <span className="live-dot" aria-hidden="true" />
        <span>本地工作区</span>
      </div>
    </aside>
  )
}
