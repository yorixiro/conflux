import { buildMemorySegmentLines, buildWeightedMemoryLines, describeMemoryItem } from '../memoryEngine';
import type { PersonaMemorySettings } from '../../types/domain';
import { estimateTextTokens } from './requestTokenEstimation';
import { memoryTopicScore } from './requestRecallRelevance';
import { narrativeText } from '../memoryNarrative';

export type AssistantMemoryLineDecision = {
  text: string;
  estimatedTokens: number;
  status: 'kept' | 'dropped_budget';
};

export type AssistantRequestMemoryPlan = {
  selectedLines: string[];
  estimatedTokens: number;
  maxTokens: number | null;
  status: 'empty' | 'within_budget' | 'trimmed_budget';
  entries: AssistantMemoryLineDecision[];
};

export type InheritedMemorySource = {
  id: string;
  memory: PersonaMemorySettings;
};

function estimateMemorySegmentTokens(lines: string[]) {
  if (!lines.length) return 0;
  return estimateTextTokens([
    '以下是当前协作者可调用的长期记忆线索。',
    '只在相关时自然使用，不要逐条复述，也不要把它们说成系统说明。',
    ...buildMemorySegmentLines(lines)
  ].join('\n'));
}

export function resolveRequestMemoryPlan(args: {
  memory?: PersonaMemorySettings;
  inheritedMemorySources?: InheritedMemorySource[];
  maxTokens: number | null;
  query?: string;
}): AssistantRequestMemoryPlan {
  const inheritedLines = args.memory?.inheritGlobal === false
    ? []
    : (args.inheritedMemorySources ?? [])
        .filter((source) => !args.memory?.excludedGlobalIds.includes(source.id))
        .filter((source) => source.memory.excludeFromGlobal !== true)
        .flatMap((source) => source.memory.personalMemories);
  const weightedLines = buildWeightedMemoryLines([
    ...(args.memory?.personalMemories ?? []),
    ...inheritedLines
  ].map((line) => line.trim()).filter(Boolean));
  if (!weightedLines.length) {
    return {
      selectedLines: [],
      estimatedTokens: 0,
      maxTokens: args.maxTokens,
      status: 'empty',
      entries: []
    };
  }

  const rendered = (line: string) => narrativeText(args.memory?.narrativeRevisions, 'entry', line, line);
  const eligible = args.query === undefined ? weightedLines : weightedLines.filter(line =>
    describeMemoryItem(line)?.tier !== 'context' || memoryTopicScore(args.query!, `${line} ${rendered(line)}`) > 0
  );
  if (args.maxTokens === null && args.query === undefined && !args.memory?.narrativeRevisions?.length) {
    return {
      selectedLines: weightedLines,
      estimatedTokens: estimateMemorySegmentTokens(weightedLines),
      maxTokens: null,
      status: 'within_budget',
      entries: weightedLines.map((text) => ({
        text,
        estimatedTokens: estimateTextTokens(text),
        status: 'kept'
      }))
    };
  }

  const selectedLines: string[] = [];
  const entries: AssistantMemoryLineDecision[] = [];

  for (const line of weightedLines) {
    if (!eligible.includes(line)) {
      entries.push({text:line, estimatedTokens:estimateTextTokens(line), status:'dropped_budget'});
      continue;
    }
    const displayLine = rendered(line);
    if (selectedLines.includes(displayLine)) continue;
    const nextLines = [...selectedLines, displayLine];
    const nextTokens = estimateMemorySegmentTokens(nextLines);
    if (args.maxTokens !== null && nextTokens > args.maxTokens) {
      entries.push({
        text: line,
        estimatedTokens: estimateTextTokens(line),
        status: 'dropped_budget'
      });
      continue;
    }

    selectedLines.push(displayLine);
    entries.push({
      text: displayLine,
      estimatedTokens: estimateTextTokens(displayLine),
      status: 'kept'
    });
  }

  return {
    selectedLines,
    estimatedTokens: estimateMemorySegmentTokens(selectedLines),
    maxTokens: args.maxTokens,
    status: entries.some((entry) => entry.status === 'dropped_budget') ? 'trimmed_budget' : 'within_budget',
    entries
  };
}
