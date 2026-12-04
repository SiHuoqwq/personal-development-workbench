import { Codex } from '@openai/codex-sdk'
import type { CodexPlanOutput, CodexProgressEvent, CodexTaskInput, CodexTaskResult } from '../shared/types'

const planSchema = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          completionCriteria: { type: 'string' },
          dependencies: { type: 'array', items: { type: 'string' } },
          skills: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'description', 'completionCriteria', 'dependencies', 'skills'],
        additionalProperties: false,
      },
    },
    nextAction: { type: 'string' },
    workbench: {
      type: ['object', 'null'],
      properties: {
        problemDefinition: {
          type: ['object', 'null'],
          properties: {
            problem: { type: ['string', 'null'] },
            targetUser: { type: ['string', 'null'] },
            scenario: { type: ['string', 'null'] },
            successCriteria: { type: ['string', 'null'] },
          },
          required: ['problem', 'targetUser', 'scenario', 'successCriteria'],
          additionalProperties: false,
        },
        options: {
          type: ['array', 'null'],
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              pros: { type: 'array', items: { type: 'string' } },
              cons: { type: 'array', items: { type: 'string' } },
            },
            required: ['id', 'name', 'pros', 'cons'],
            additionalProperties: false,
          },
        },
        chosenOptionId: { type: ['string', 'null'] },
        chosenOptionRationale: { type: ['string', 'null'] },
        nextStep: { type: ['string', 'null'] },
        feedback: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              stageId: { type: 'string' },
              taskId: { type: ['string', 'null'] },
              summary: { type: 'string' },
              reproductionSteps: { type: 'string' },
              expectedResult: { type: 'string' },
              artifactIds: { type: 'array', items: { type: 'string' } },
            },
            required: ['stageId', 'taskId', 'summary', 'reproductionSteps', 'expectedResult', 'artifactIds'],
            additionalProperties: false,
          },
        },
        validations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              stageId: { type: 'string' },
              taskId: { type: ['string', 'null'] },
              result: { type: 'string', enum: ['passed', 'failed', 'needs-iteration'] },
              notes: { type: 'string' },
              artifactIds: { type: 'array', items: { type: 'string' } },
              feedbackId: { type: ['string', 'null'] },
            },
            required: ['stageId', 'taskId', 'result', 'notes', 'artifactIds', 'feedbackId'],
            additionalProperties: false,
          },
        },
      },
      required: ['problemDefinition', 'options', 'chosenOptionId', 'chosenOptionRationale', 'nextStep', 'feedback', 'validations'],
      additionalProperties: false,
    },
  },
  required: ['summary', 'tasks', 'nextAction', 'workbench'],
  additionalProperties: false,
} as const

function parsePlan(response: string): CodexPlanOutput | null {
  try {
    const parsed = JSON.parse(response) as CodexPlanOutput
    if (!parsed || typeof parsed.summary !== 'string' || !Array.isArray(parsed.tasks) || typeof parsed.nextAction !== 'string') {
      return null
    }
    // The strict wire schema uses null for omitted changes. Keep existing project fields on partial updates.
    if (parsed.workbench) {
      const update = Object.fromEntries(Object.entries(parsed.workbench).filter(([, value]) => value !== null))
      if (update.problemDefinition) {
        update.problemDefinition = Object.fromEntries(Object.entries(update.problemDefinition).filter(([, value]) => value !== null))
      }
      parsed.workbench = update
    } else {
      delete parsed.workbench
    }
    return parsed
  } catch {
    return null
  }
}

function itemMessage(item: { type: string; text?: string }): string {
  if (item.type === 'command_execution') return '正在读取或检查项目文件'
  if (item.type === 'file_change') return '正在写入代码修改'
  if (item.type === 'reasoning') return '正在分析实现方案'
  if (item.type === 'agent_message') return item.text?.slice(0, 120) || '正在整理结果'
  return `正在处理 ${item.type}`
}

export async function runCodexTask(
  input: CodexTaskInput,
  onProgress?: (event: CodexProgressEvent) => void,
): Promise<CodexTaskResult> {
  const codex = new Codex()
  const threadOptions = {
    workingDirectory: input.projectRoot,
    sandboxMode: input.mode === 'develop' ? 'workspace-write' as const : 'read-only' as const,
    skipGitRepoCheck: true,
    approvalPolicy: 'never' as const,
    webSearchMode: 'disabled' as const,
  }
  const thread = input.threadId
    ? codex.resumeThread(input.threadId, threadOptions)
    : codex.startThread(threadOptions)
  onProgress?.({ type: 'started', message: 'Codex 已开始工作' })
  const streamed = await thread.runStreamed(
    [
      input.mode === 'develop'
        ? '你是个人开发工作台中的 Codex 开发助手。请在项目目录中完成用户要求的开发工作，并在最后输出结构化结果。'
        : '你是个人开发工作台中的 Codex 规划助手。只分析项目并拆分任务，不修改文件。',
      `项目目录：${input.projectRoot}`,
      `当前阶段：${input.stageId}`,
      `当前任务：${input.taskId ?? '暂无'}`,
      `用户指定技能：${input.skills.join('、') || '暂无'}`,
      `用户需求：${input.prompt}`,
      '无需更新工作台时将 workbench 填 null。部分更新时，未变更的字段填 null，没有新增的反馈或验证填空数组。',
      '请读取必要的项目文件后，严格输出符合 JSON schema 的结果。任务要小而可执行，完成条件要可验证。如果用户需求中包含问题、目标用户、场景、成功标准、候选方案、方案理由或下一步，请填写 workbench 字段。能确定的内容才填写，不要编造实际使用反馈和验证结果。',
    ].join('\n'),
    { outputSchema: planSchema },
  )
  const items: Array<{ type: string; text?: string }> = []
  let response = ''
  for await (const event of streamed.events) {
    if (event.type === 'item.started' || event.type === 'item.updated' || event.type === 'item.completed') {
      const item = event.item as { type: string; text?: string }
      if (event.type === 'item.completed') {
        items.push(item)
      }
      if (item.type === 'agent_message' && item.text) {
        response = item.text
      }
      onProgress?.({ type: 'item', itemType: item.type, message: itemMessage(item) })
    }
    if (event.type === 'turn.completed') {
      onProgress?.({ type: 'completed', message: 'Codex 已完成，正在同步工作台' })
    }
    if (event.type === 'turn.failed') {
      throw new Error(event.error.message)
    }
  }
  return {
    threadId: thread.id,
    response,
    structured: parsePlan(response),
  }
}

export { parsePlan }
