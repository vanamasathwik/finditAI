import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import { v4 as uuidv4 } from 'uuid';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import { runImageIntelligenceAgent } from './imageIntelligenceAgent.js';
import { runDescriptionAnalysisAgent, detectDuplicateItem } from './descriptionAnalysisAgent.js';
import { runSmartMatchingAgent } from './smartMatchingAgent.js';
import { runNotificationAgent } from './notificationAgent.js';
import { logAgentEvent } from './agentLogger.js';

const WorkflowState = Annotation.Root({
  workflowRunId: Annotation(),
  mode: Annotation(), // 'lost' | 'found'
  item: Annotation(),
  localImagePath: Annotation(),
  institutionId: Annotation(),
  imageMetadata: Annotation(),
  imageVector: Annotation(),
  nlpAnalysis: Annotation(),
  textVector: Annotation(),
  duplicateFlag: Annotation(),
  matches: Annotation(),
  notificationsSent: Annotation(),
});

async function imageIntelligenceNode(state) {
  const { imageMetadata, imageVector } = await runImageIntelligenceAgent({
    itemInput: state.item,
    localImagePath: state.localImagePath,
    workflowRunId: state.workflowRunId,
    itemId: state.item.itemId,
    institutionId: state.institutionId,
  });
  return { imageMetadata, imageVector };
}

async function descriptionAnalysisNode(state) {
  const { nlpAnalysis, textVector } = await runDescriptionAnalysisAgent({
    itemInput: state.item,
    imageMetadata: state.imageMetadata,
    workflowRunId: state.workflowRunId,
    itemId: state.item.itemId,
    institutionId: state.institutionId,
  });

  // Duplicate detection against active items of same type
  const Model = state.mode === 'lost' ? LostItem : FoundItem;
  const existing = await Model.find({
    institutionId: state.institutionId,
    itemId: { $ne: state.item.itemId },
    status: { $ne: 'Recovered' },
  }).limit(40);

  const duplicateFlag = detectDuplicateItem(textVector, state.item, existing);

  // Persist AI enrichment back to the MongoDB document
  const updatedItem = await Model.findOneAndUpdate(
    { itemId: state.item.itemId },
    {
      $set: {
        imageMetadata: state.imageMetadata,
        nlpAnalysis,
        embeddingReference: {
          vector: state.imageVector,
          textVector,
          model: state.imageMetadata.mode === 'gemini-vision' ? 'gemini-vision-semantic-v1' : 'demo-semantic-v1',
        },
        duplicateFlag,
      },
    },
    { new: true }
  );

  return {
    nlpAnalysis,
    textVector,
    duplicateFlag,
    item: updatedItem || state.item,
  };
}

async function smartMatchingNode(state) {
  const matches = await runSmartMatchingAgent({
    mode: state.mode,
    item: state.item,
    workflowRunId: state.workflowRunId,
    institutionId: state.institutionId,
  });
  return { matches };
}

async function notificationNode(state) {
  const matches = state.matches || [];
  let count = 0;

  for (const match of matches.slice(0, 3)) {
    await runNotificationAgent({
      workflowRunId: state.workflowRunId,
      userId: match.lostOwnerId,
      title: `Potential Match Found (${match.finalMatchScore}% ${match.classification})`,
      message: `FindIt AI detected a ${match.finalMatchScore}% match for your lost item. Review visual comparison and complete ownership verification.`,
      type: 'potential_match',
      relatedMatchId: match.matchId,
      relatedItemId: match.lostItemId,
      institutionId: state.institutionId,
    });
    count++;
  }

  return { notificationsSent: count };
}

const workflowGraph = new StateGraph(WorkflowState)
  .addNode('imageIntelligence', imageIntelligenceNode)
  .addNode('descriptionAnalysis', descriptionAnalysisNode)
  .addNode('smartMatching', smartMatchingNode)
  .addNode('notification', notificationNode)
  .addEdge(START, 'imageIntelligence')
  .addEdge('imageIntelligence', 'descriptionAnalysis')
  .addEdge('descriptionAnalysis', 'smartMatching')
  .addEdge('smartMatching', 'notification')
  .addEdge('notification', END)
  .compile();

export async function executeItemIngestionWorkflow({ mode, item, localImagePath }) {
  const workflowRunId = `WF-${uuidv4().slice(0, 8).toUpperCase()}`;
  const start = Date.now();

  await logAgentEvent({
    workflowRunId,
    agentName: 'Workflow Orchestrator',
    action: `Started LangGraph ${mode.toUpperCase()} item pipeline`,
    details: `Processing ${item.itemId} (${item.itemName}) across 4 ingestion & matching agents.`,
    status: 'started',
    relatedItemId: item.itemId,
    institutionId: item.institutionId,
    mode: 'deterministic',
  });

  const finalState = await workflowGraph.invoke({
    workflowRunId,
    mode,
    item,
    localImagePath,
    institutionId: item.institutionId,
    matches: [],
    notificationsSent: 0,
  });

  await logAgentEvent({
    workflowRunId,
    agentName: 'Workflow Orchestrator',
    action: `Completed ${mode.toUpperCase()} item pipeline`,
    details: `Generated ${finalState.matches?.length || 0} candidate match(es), dispatched ${finalState.notificationsSent || 0} notification(s).`,
    status: 'completed',
    relatedItemId: item.itemId,
    institutionId: item.institutionId,
    durationMs: Date.now() - start,
    mode: 'deterministic',
  });

  return finalState;
}

