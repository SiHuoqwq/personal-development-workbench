import type { CodexPlanOutput, PlanningRecord, ProjectRecord } from './types'
import { addFeedback, addTask, addValidation, recordAiActivity } from './project-state'
import { getPlanningRecord, saveNextStep, savePlanningRecord } from './project-planning'

export function applyCodexWorkbenchUpdate(
  project: ProjectRecord,
  stageId: string,
  plan: CodexPlanOutput,
  tool = 'Codex',
  skills: string[] = [],
): ProjectRecord {
  let nextProject = project
  const update = plan.workbench
  if (update) {
    const currentPlanning = getPlanningRecord(nextProject)
    const planning: PlanningRecord = {
      ...currentPlanning,
      problemDefinition: {
        ...currentPlanning.problemDefinition,
        ...update.problemDefinition,
      },
      options: update.options ?? currentPlanning.options,
      chosenOptionId: update.chosenOptionId === undefined ? currentPlanning.chosenOptionId : update.chosenOptionId,
      chosenOptionRationale: update.chosenOptionRationale ?? currentPlanning.chosenOptionRationale,
    }
    if (update.problemDefinition || update.options || update.chosenOptionId !== undefined || update.chosenOptionRationale !== undefined) {
      nextProject = savePlanningRecord(nextProject, planning)
    }
    if (update.nextStep !== undefined) {
      nextProject = saveNextStep(nextProject, update.nextStep)
    }
    for (const feedback of update.feedback ?? []) {
      nextProject = addFeedback(nextProject, feedback)
    }
    for (const validation of update.validations ?? []) {
      nextProject = addValidation(nextProject, validation)
    }
  }
  for (const task of plan.tasks) {
    const duplicate = nextProject.tasks.some((candidate) =>
      candidate.stageId === stageId && candidate.title.trim().toLowerCase() === task.title.trim().toLowerCase(),
    )
    if (duplicate) {
      continue
    }
    nextProject = addTask(nextProject, {
      stageId,
      title: task.title,
      description: task.description,
      completionCriteria: task.completionCriteria,
      dependencies: task.dependencies,
    })
  }
  return recordAiActivity(nextProject, {
    source: 'workbench',
    tool,
    skills,
    stageId,
    taskId: nextProject.currentTaskId,
    goal: plan.summary,
    result: plan.summary,
    nextAction: update?.nextStep ?? plan.nextAction,
  })
}
