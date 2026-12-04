import type { PlanningOption, PlanningRecord, ProblemDefinition, ProjectRecord, WorkflowStageId } from './types'

export type { PlanningOption, PlanningRecord, ProblemDefinition }

export type PlanningProject = ProjectRecord & {
  planning?: PlanningRecord
  nextStep?: string
}

const PLANNING_STAGE_IDS: ReadonlySet<string> = new Set([
  'problem-definition',
  'solution-comparison',
  'solution-confirmation',
])

function now(): string {
  return new Date().toISOString()
}

function readPlanning(project: ProjectRecord): PlanningRecord | undefined {
  return (project as PlanningProject).planning
}

export function createPlanningRecord(): PlanningRecord {
  return {
    problemDefinition: {
      problem: '',
      targetUser: '',
      scenario: '',
      successCriteria: '',
    },
    options: [],
    chosenOptionId: null,
    chosenOptionRationale: '',
    updatedAt: now(),
  }
}

export function getPlanningRecord(project: ProjectRecord): PlanningRecord {
  return readPlanning(project) ?? createPlanningRecord()
}

export function isPlanningStage(stageId: WorkflowStageId): boolean {
  return PLANNING_STAGE_IDS.has(stageId)
}

export function editProblemDefinition(
  planning: PlanningRecord,
  change: Partial<ProblemDefinition>,
): PlanningRecord {
  return {
    ...planning,
    problemDefinition: {
      ...planning.problemDefinition,
      ...change,
    },
  }
}

export function editPlanningOptions(
  planning: PlanningRecord,
  options: PlanningOption[],
): PlanningRecord {
  const chosenOptionId = options.some((option) => option.id === planning.chosenOptionId)
    ? planning.chosenOptionId
    : null
  return {
    ...planning,
    options,
    chosenOptionId,
  }
}

export function choosePlanningOption(
  planning: PlanningRecord,
  chosenOptionId: string | null,
  chosenOptionRationale: string,
): PlanningRecord {
  return {
    ...planning,
    chosenOptionId,
    chosenOptionRationale,
  }
}

export function savePlanningRecord(project: ProjectRecord, planning: PlanningRecord): ProjectRecord {
  const nextProject: PlanningProject = {
    ...project,
    planning: {
      ...planning,
      options: planning.options.map((option) => ({
        ...option,
        name: option.name.trim(),
        pros: option.pros.map((pro) => pro.trim()).filter(Boolean),
        cons: option.cons.map((con) => con.trim()).filter(Boolean),
      })),
      problemDefinition: {
        problem: planning.problemDefinition.problem.trim(),
        targetUser: planning.problemDefinition.targetUser.trim(),
        scenario: planning.problemDefinition.scenario.trim(),
        successCriteria: planning.problemDefinition.successCriteria.trim(),
      },
      chosenOptionRationale: planning.chosenOptionRationale.trim(),
      updatedAt: now(),
    },
    updatedAt: now(),
  }
  return {
    ...nextProject,
    resumeSnapshot: {
      ...project.resumeSnapshot,
      nextAction: nextProject.nextStep ?? project.resumeSnapshot.nextAction,
      updatedAt: nextProject.updatedAt,
    },
  }
}

export function saveNextStep(project: ProjectRecord, nextStep: string): ProjectRecord {
  const nextProject: PlanningProject = {
    ...project,
    nextStep: nextStep.trim() || undefined,
    updatedAt: now(),
  }
  return {
    ...nextProject,
    resumeSnapshot: {
      ...project.resumeSnapshot,
      nextAction: nextProject.nextStep ?? project.resumeSnapshot.nextAction,
      updatedAt: nextProject.updatedAt,
    },
  }
}
