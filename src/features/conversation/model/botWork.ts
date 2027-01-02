import type { MessagePart, ReasoningPart, ToolCallPart } from '@/services/types'

export const MAX_STEP_LINES = 3

export type StepIcon = 'thinking' | 'search' | 'read'

export type StepLine = {
  id: string
  icon: StepIcon
  text: string
  active: boolean
}

export type VisibleSteps = {
  lines: StepLine[]
  moreCount: number
}

export function workStepCount(parts: MessagePart[]): number {
  const reasoning = parts.some((part) => part.type === 'reasoning')
  const tools = parts.filter((part) => part.type === 'tool').length
  return (reasoning ? 1 : 0) + tools
}

export function workDurationMs(
  parts: MessagePart[],
  storedDurationMs?: number,
): number {
  if (storedDurationMs && storedDurationMs > 0) {
    return storedDurationMs
  }
  const reasoning = parts.find((part): part is ReasoningPart => part.type === 'reasoning')
  return reasoning?.durationMs ?? 0
}

export function formatWorkedLabel(durationMs: number, stepCount: number): string {
  const seconds = Math.max(1, Math.round(durationMs / 1000) || 1)
  const steps = stepCount === 1 ? '1 step' : `${stepCount} steps`
  return `Worked for ${seconds}s · ${steps}`
}

export function toolFailureMessage(parts: MessagePart[]): string | null {
  const failed = parts.find(
    (part): part is ToolCallPart => part.type === 'tool' && Boolean(part.errorMessage),
  )
  return failed?.errorMessage ?? null
}

export function hasWorkParts(parts: MessagePart[]): boolean {
  return parts.some((part) => part.type === 'reasoning' || part.type === 'tool')
}

function toolIcon(name: string): StepIcon {
  if (name === 'search') {
    return 'search'
  }
  if (name === 'read' || name === 'open') {
    return 'read'
  }
  return 'thinking'
}

function workingToolText(tool: ToolCallPart): string {
  if (tool.errorMessage) {
    return tool.errorMessage
  }
  if (tool.summary) {
    return finishedToolLine(tool)
  }
  const label = tool.label.trim()
  return label.endsWith('…') ? label : `${label}…`
}

export function finishedToolLine(tool: ToolCallPart): string {
  if (tool.errorMessage) {
    return tool.errorMessage
  }
  if (tool.name === 'search') {
    const query = tool.args.trim()
    const searched = query ? `Searched "${query}"` : 'Searched'
    return tool.summary ? `${searched} · ${tool.summary}` : searched
  }
  if (tool.name === 'read' || tool.name === 'open') {
    const target = tool.args.trim() || tool.label
    return `Read ${target}`
  }
  return tool.summary ? `${tool.label} · ${tool.summary}` : tool.label
}

export function workingSteps(parts: MessagePart[]): StepLine[] {
  const steps: StepLine[] = []
  const reasoning = parts.find((part): part is ReasoningPart => part.type === 'reasoning')
  if (reasoning) {
    steps.push({
      id: reasoning.id,
      icon: 'thinking',
      text: reasoning.done ? 'Thought it through' : 'Thinking…',
      active: !reasoning.done,
    })
  }
  for (const part of parts) {
    if (part.type !== 'tool') {
      continue
    }
    const finished = Boolean(part.summary || part.errorMessage)
    steps.push({
      id: part.id,
      icon: toolIcon(part.name),
      text: workingToolText(part),
      active: !finished,
    })
  }
  if (steps.length > 0 && !steps.some((step) => step.active)) {
    const last = steps[steps.length - 1]
    if (last) {
      steps[steps.length - 1] = { ...last, active: true }
    }
  }
  return steps
}

export function visibleStepLines(
  steps: StepLine[],
  concurrentBots: boolean,
): VisibleSteps {
  if (steps.length === 0) {
    return { lines: [], moreCount: 0 }
  }
  if (concurrentBots) {
    const latest = steps[steps.length - 1]
    return { lines: latest ? [latest] : [], moreCount: 0 }
  }
  if (steps.length <= MAX_STEP_LINES) {
    return { lines: steps, moreCount: 0 }
  }
  return {
    lines: steps.slice(-MAX_STEP_LINES),
    moreCount: steps.length - MAX_STEP_LINES,
  }
}

export function reasoningSummary(parts: MessagePart[]): string {
  const reasoning = parts.find((part): part is ReasoningPart => part.type === 'reasoning')
  return reasoning?.text.trim() ?? ''
}

export function toolParts(parts: MessagePart[]): ToolCallPart[] {
  return parts.filter((part): part is ToolCallPart => part.type === 'tool')
}
