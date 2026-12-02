export default function App() {
  return (
    <main className="app-shell">
      <section className="empty-state" aria-labelledby="workbench-title">
        <div className="brand-mark" aria-hidden="true">W</div>
        <p className="eyebrow">LOCAL DEVELOPMENT CONTROL ROOM</p>
        <h1 id="workbench-title">个人开发工作台</h1>
        <p className="empty-state__description">
          把问题、方案、任务、AI 工作、反馈和验证串成一条可以随时恢复的开发流程。
        </p>
        <button className="primary-button" type="button">
          导入已有项目
        </button>
        <p className="empty-state__hint">从一个真实的本地项目文件夹开始。</p>
      </section>
    </main>
  )
}
