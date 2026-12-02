# Personal Development Workbench Implementation Plan

> For agentic workers, use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Build a local desktop workbench that imports real project folders and presents the full development workflow, current progress, next action, AI tool usage, feedback, and validation history in one project dashboard.

**Architecture:** Use an Electron main process for local folder access, JSON persistence, attachment copying, and IPC handlers. Use a React renderer for the dashboard, workflow timeline, task detail, AI activity records, feedback, and validation controls. Keep the workflow model and state transitions in shared TypeScript modules so they can be tested without a window.

**Tech Stack:** Electron, electron-vite, React, TypeScript, Vite, Vitest, React Testing Library, plain CSS, and the browser-compatible File API only for renderer display. No UI framework is required for the first version.

**Spec:** docs/superpowers/specs/2026-12-02-personal-development-workbench-design.md

## Global Constraints

- The first version runs locally on the current computer.
- Each workbench project is bound to a real local project folder.
- Existing project folders can be imported.
- The universal workflow supports optional project-specific stages.
- Key transitions require explicit user confirmation.
- Workbench AI work is recorded automatically where the app can observe it.
- External AI work is entered manually and supports Codex, DSH, and workbuddy.
- Manual notes and screenshots form a valid validation record.
- One project can contain many tasks while only one task is the current execution task.
- Corrected history keeps a change trace.

## Review Focus

- Reopening an imported project after the app restarts must restore the current stage, task, next action, and recent verification from local storage.
- Importing the same folder twice must preserve one project identity and avoid duplicate project records.
- A user must be unable to advance across a confirmation gate without an explicit confirmation action.
- An external AI record must remain usable when the tool is Codex, DSH, workbuddy, or a future manually entered tool name.
- Feedback screenshots and validation results must remain associated with the correct task after edits and project reloads.

---

## File Map

### Application shell

- Create package.json for scripts and dependencies.
- Create tsconfig.json and tsconfig.node.json for shared, main, and renderer TypeScript.
- Create vite.config.ts for the React renderer.
- Create electron.vite.config.ts for the Electron main, preload, and renderer entry points.
- Create src/main/main.ts for the Electron window and app lifecycle.
- Create src/main/preload.ts for the typed renderer bridge.
- Create src/renderer/index.html and src/renderer/src/main.tsx for the React entry point.
- Create src/renderer/src/styles.css for the dashboard visual system.
- Create src/renderer/src/components/ImportProjectDialog.tsx for existing-folder import.

### Shared domain and persistence

- Create src/shared/workflow.ts for stage definitions and transition rules.
- Create src/shared/types.ts for project, task, activity, feedback, validation, artifact, and history types.
- Create src/shared/project-state.ts for pure state updates and recovery snapshot generation.
- Create src/main/project-store.ts for local JSON persistence.
- Create src/main/project-import.ts for folder identity, initial project creation, and import metadata.
- Create src/main/attachment-store.ts for copying screenshots into app-managed local storage.

### Renderer components

- Create src/renderer/src/App.tsx for project selection and the main layout.
- Create src/renderer/src/components/ProjectSidebar.tsx for imported project navigation.
- Create src/renderer/src/components/ProjectHeader.tsx for current progress and resume information.
- Create src/renderer/src/components/WorkflowTimeline.tsx for the full workflow.
- Create src/renderer/src/components/StageDetail.tsx for the selected stage and task list.
- Create src/renderer/src/components/ActivityPanel.tsx for AI skill, tool, file, and history records.
- Create src/renderer/src/components/FeedbackPanel.tsx for screenshots and user feedback.
- Create src/renderer/src/components/ValidationPanel.tsx for validation notes and results.
- Create src/renderer/src/components/ConfirmGate.tsx for user confirmation actions.
- Create src/renderer/src/components/ImportProjectDialog.tsx for existing-folder import.
- Create src/renderer/src/components/ExternalAiRecordDialog.tsx for Codex, DSH, workbuddy, and custom AI records.

### Tests

- Create src/shared/workflow.test.ts.
- Create src/shared/project-state.test.ts.
- Create src/main/project-store.test.ts.
- Create src/main/project-import.test.ts.
- Create src/renderer/src/App.test.tsx.

---

## Task 1: Scaffold the local desktop application

**Files:**

- Create package.json
- Create tsconfig.json
- Create tsconfig.node.json
- Create vite.config.ts
- Create electron.vite.config.ts
- Create src/main/main.ts
- Create src/main/preload.ts
- Create src/renderer/index.html
- Create src/renderer/src/main.tsx
- Create src/renderer/src/App.tsx
- Create src/renderer/src/styles.css

**Interfaces:**

- Produces a window.workbench bridge with typed placeholders for project listing, project import, project save, attachment selection, and app data loading.
- Produces scripts dev, build, test, and typecheck.

- [ ] Step 1: Write the renderer smoke test

Create src/renderer/src/App.test.tsx and assert that the initial application renders the workbench name and an empty-project import action.

- [ ] Step 2: Run the smoke test and verify the scaffold fails before implementation

Run npm test -- --run src/renderer/src/App.test.tsx.

Expected result is a missing application module or missing test environment error.

- [ ] Step 3: Create the Electron and Vite scaffold

Add the package scripts, TypeScript configuration, Electron main process, preload bridge, React entry point, and initial app shell. Keep the main process responsible for native access and the renderer responsible for UI state.

- [ ] Step 4: Run the smoke test and typecheck

Run npm test -- --run src/renderer/src/App.test.tsx and npm run typecheck.

Expected result is a passing smoke test and no TypeScript errors.

- [ ] Step 5: Commit

Use git add package.json tsconfig.json tsconfig.node.json vite.config.ts electron.vite.config.ts src && git commit -m "feat: scaffold local workbench".

---

## Task 2: Add the shared workflow model and local project persistence

**Files:**

- Create src/shared/types.ts
- Create src/shared/workflow.ts
- Create src/shared/project-state.ts
- Create src/shared/workflow.test.ts
- Create src/shared/project-state.test.ts
- Create src/main/project-store.ts
- Create src/main/project-store.test.ts

**Interfaces:**

- WorkflowStageId is a string union containing the ten standard stages from the spec.
- ProjectRecord includes id, name, rootPath, currentStageId, currentTaskId, stages, tasks, activities, feedback, validations, artifacts, history, and resumeSnapshot.
- advanceStage(project: ProjectRecord, stageId: WorkflowStageId): ProjectRecord returns a new project after a confirmed transition or throws a typed transition error.
- confirmStage(project: ProjectRecord, stageId: WorkflowStageId, note?: string): ProjectRecord records the explicit user confirmation.
- createResumeSnapshot(project: ProjectRecord): ResumeSnapshot derives the information shown after reopening.
- ProjectStore.load(): Promise<WorkbenchData>, ProjectStore.save(data: WorkbenchData): Promise<void>, and ProjectStore.upsertProject(project: ProjectRecord): Promise<void> persist JSON below the Electron user data directory.

- [ ] Step 1: Write failing workflow tests

Test the standard stage order, blocked transitions without confirmation, explicit confirmation, one current task, task completion, pause state, and resume snapshot generation.

- [ ] Step 2: Run the workflow tests

Run npm test -- --run src/shared/workflow.test.ts src/shared/project-state.test.ts.

Expected result is failure because the shared types and transition functions do not exist.

- [ ] Step 3: Implement the shared types and pure state functions

Define the domain types and implement immutable updates for stage confirmation, task activation, task completion, feedback, validation, and resume snapshot generation. Preserve history entries for each state change.

- [ ] Step 4: Write failing persistence tests

Use a temporary directory and test saving, loading, updating a project, and recovering data after a new store instance is created.

- [ ] Step 5: Implement ProjectStore

Store the workbench data in a JSON file below Electron's app.getPath("userData"). Use atomic replacement when writing so a failed write does not leave a partial state file.

- [ ] Step 6: Run shared and persistence tests

Run npm test -- --run src/shared/workflow.test.ts src/shared/project-state.test.ts src/main/project-store.test.ts.

Expected result is PASS.

- [ ] Step 7: Commit

Use git add src/shared src/main/project-store.ts src/main/project-store.test.ts && git commit -m "feat: add workflow state and local persistence".

---

## Task 3: Import existing project folders and store attachments

**Files:**

- Create src/main/project-import.ts
- Create src/main/attachment-store.ts
- Create src/main/project-import.test.ts
- Modify src/main/main.ts
- Modify src/main/preload.ts
- Modify src/shared/types.ts

**Interfaces:**

- importProjectFolder(rootPath: string, existing: WorkbenchData): Promise<ProjectImportResult> returns an existing project when the normalized root path is already registered, or a new project with the standard workflow and an initial history entry.
- copyAttachment(sourcePath: string, projectId: string): Promise<ArtifactRecord> copies a screenshot into the app-managed attachment directory and returns its metadata.
- The preload bridge exposes listProjects, importProjectFolder, pickProjectFolder, pickAttachment, and copyAttachment.

- [ ] Step 1: Write failing import tests

Test normalized path matching, duplicate import behavior, initial project creation, and missing-folder errors.

- [ ] Step 2: Implement folder import and identity matching

Normalize absolute paths with Windows case handling. Use the folder path as the stable external identity while keeping a generated internal project id.

- [ ] Step 3: Implement attachment copying

Copy selected screenshots into app-managed storage using project and artifact identifiers. Store the original name, local path, media type, created time, and task or stage association.

- [ ] Step 4: Connect native dialogs and IPC

Add folder selection, file selection, project import, project listing, and attachment copy handlers in the main process and preload bridge.

- [ ] Step 5: Run import tests and typecheck

Run npm test -- --run src/main/project-import.test.ts and npm run typecheck.

Expected result is PASS with no TypeScript errors.

- [ ] Step 6: Commit

Use git add src/main src/shared/types.ts && git commit -m "feat: import project folders and attachments".

---

## Task 4: Implement the dashboard, workflow timeline, and confirmation gates

**Files:**

- Create src/renderer/src/components/ProjectSidebar.tsx
- Create src/renderer/src/components/ImportProjectDialog.tsx
- Create src/renderer/src/components/ProjectHeader.tsx
- Create src/renderer/src/components/WorkflowTimeline.tsx
- Create src/renderer/src/components/StageDetail.tsx
- Create src/renderer/src/components/ConfirmGate.tsx
- Modify src/renderer/src/App.tsx
- Modify src/renderer/src/styles.css

**Interfaces:**

- App loads persisted projects through the preload bridge and keeps one selected project.
- WorkflowTimeline receives project, selectedStageId, and onSelectStage.
- StageDetail receives a project and stage id and exposes actions for task activation, task completion, stage confirmation, pause, and resume.
- ConfirmGate receives a stage transition and emits a confirmation note.

- [ ] Step 1: Extend the UI test with a persisted project fixture

Assert that the header shows the current stage, current task, next action, and recent validation after loading a project fixture.

- [ ] Step 2: Add the dashboard layout

Build the sidebar, existing-folder import dialog, status header, main work area, workflow timeline, stage detail, and confirmation gate. The first screen should prioritize current progress and the next action.

- [ ] Step 3: Add state-changing IPC calls

Wire user actions to pure state updates, save the resulting project, and refresh the selected project without losing the selected stage.

- [ ] Step 4: Add responsive visual styling

Use a quiet dark workspace palette, clear stage states, compact metadata, readable task hierarchy, and a prominent next-action control. Keep the first version usable on a typical laptop screen.

- [ ] Step 5: Run renderer tests and build

Run npm test -- --run src/renderer/src/App.test.tsx, npm run typecheck, and npm run build.

Expected result is PASS, no type errors, and a generated production renderer build.

- [ ] Step 6: Commit

Use git add src/renderer && git commit -m "feat: add workflow dashboard".

---

## Task 5: Add AI activity, external tool records, feedback, and validation

**Files:**

- Create src/renderer/src/components/ActivityPanel.tsx
- Create src/renderer/src/components/ExternalAiRecordDialog.tsx
- Create src/renderer/src/components/FeedbackPanel.tsx
- Create src/renderer/src/components/ValidationPanel.tsx
- Modify src/shared/types.ts
- Modify src/shared/project-state.ts
- Modify src/renderer/src/components/StageDetail.tsx
- Modify src/renderer/src/App.tsx
- Modify src/renderer/src/styles.css

**Interfaces:**

- recordAiActivity(project, input: AiActivityInput): ProjectRecord adds a skill, tool, goal, result, file list, and stage or task association.
- addFeedback(project, input: FeedbackInput): ProjectRecord adds text, reproduction steps, expected result, screenshots, and task association.
- addValidation(project, input: ValidationInput): ProjectRecord adds pass, fail, or needs-iteration result, notes, and attachments.
- ExternalAiRecordDialog offers Codex, DSH, workbuddy, and a custom tool name.
- ActivityPanel groups records by stage and shows tool, skill, result, and linked files.

- [ ] Step 1: Write failing state tests

Test adding an external AI record, adding feedback with an attachment, adding a validation result, and preserving associations after project reload.

- [ ] Step 2: Implement pure record updates

Add immutable record functions with history entries. Keep external AI records source-labelled and allow future tools without changing the type union.

- [ ] Step 3: Add the external AI record dialog

Capture tool name, skill names, task, prompt summary, completed work, files, and next action. Save it to the selected project.

- [ ] Step 4: Add feedback and screenshot capture

Let the user enter feedback and reproduction steps, choose screenshots through the native file dialog, copy them into project attachments, and associate them with the current task.

- [ ] Step 5: Add validation recording

Let the user record pass, fail, or needs-iteration with notes and attachments. Update the resume snapshot and current next action from the result.

- [ ] Step 6: Run tests and build

Run npm test -- --run src/shared/project-state.test.ts src/renderer/src/App.test.tsx, npm run typecheck, and npm run build.

Expected result is PASS, no type errors, and a successful production build.

- [ ] Step 7: Commit

Use git add src/shared src/renderer && git commit -m "feat: record AI work feedback and validation".

---

## Task 6: Add project recovery and history presentation

**Files:**

- Modify src/renderer/src/components/ProjectHeader.tsx
- Modify src/renderer/src/components/ActivityPanel.tsx
- Modify src/renderer/src/components/StageDetail.tsx
- Modify src/renderer/src/App.tsx
- Modify src/renderer/src/styles.css

**Interfaces:**

- The header presents ResumeSnapshot fields for current stage, current task, recent completion, next action, waiting owner, recent feedback, recent validation, and recent AI tools.
- The activity view presents history entries in chronological order with a link to the affected stage or task.

- [ ] Step 1: Add recovery and history assertions to the UI test

Assert that a project loaded from persisted data shows the recovery snapshot and that the history view includes confirmation, feedback, AI activity, and validation events.

- [ ] Step 2: Implement recovery information

Promote the resume snapshot into the top section and keep the next action available as a primary continuation control.

- [ ] Step 3: Implement chronological history

Render a compact history list with timestamps, event type, summary, source, and associated stage or task.

- [ ] Step 4: Run tests and build

Run npm test -- --run src/renderer/src/App.test.tsx, npm run typecheck, and npm run build.

Expected result is PASS, no type errors, and a successful production build.

- [ ] Step 5: Commit

Use git add src/renderer && git commit -m "feat: add project recovery and history".

---

## Task 7: Verify the end-to-end local workflow

**Files:**

- Modify any implementation files required by verification findings.
- Create docs/superpowers/plans/verification-notes.md only if a reproducible issue needs a written record.

- [ ] Step 1: Run the complete automated test suite

Run npm test -- --run.

Expected result is PASS for all shared, persistence, import, and renderer tests.

- [ ] Step 2: Run typecheck and production build

Run npm run typecheck and npm run build.

Expected result is no TypeScript errors and a successful renderer build.

- [ ] Step 3: Run the desktop app manually

Run npm run dev. Import an existing project folder, confirm the initial project, add a task, activate it, record an external Codex or DSH or workbuddy activity, add feedback with a screenshot, record validation, close the app, and reopen it.

Expected result is that the project folder remains linked, the current task and next action are restored, and all activity, feedback, screenshot, and validation records remain visible.

- [ ] Step 4: Verify confirmation gates

Attempt to advance a stage without confirmation and verify the transition is rejected. Confirm the stage and verify that the next stage becomes available.

- [ ] Step 5: Verify duplicate import

Import the same folder again and verify that the existing project opens instead of creating a duplicate.

- [ ] Step 6: Review the final diff

Run git status --short and inspect the changed files. Confirm that no generated build output, attachment data, or unrelated workspace files are committed.




