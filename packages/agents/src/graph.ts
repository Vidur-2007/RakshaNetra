/**
 * The investigation graph (docs/SPEC_A_AGENTS.md §3.3). The only file that imports LangGraph; it is
 * reached through `import('./graph')`, so the library stays out of the first load.
 *
 *   planner ─┬─ text (message → link) ─┐
 *            ├─ payment ───────────────┤
 *            ├─ media ─────────────────┼─ intel → reconciler → summary
 *            └─ voice ─────────────────┘
 *
 * LangGraph finishes all parallel nodes before it starts the next ones, so message → link is its
 * own subgraph: as plain nodes, the link agent would wait for a slow voice note.
 */
import { Annotation, END, START, StateGraph } from '@langchain/langgraph/web';
import { forAgent, type RunContext } from './context';
import * as nodes from './nodes';
import { planner, type Branch } from './planner';

/** Routing only. The CaseFile lives in the store, so steps can be shown while they run. */
const State = Annotation.Root({
  branches: Annotation<Branch[]>({ reducer: (_old, next) => next, default: () => [] }),
  urls: Annotation<string[]>({ reducer: (_old, next) => next, default: () => [] }),
});

const AFTER_PLANNING = ['text', 'payment', 'media', 'voice', 'intel'] as const;

function buildGraph(ctx: RunContext) {
  const run =
    (agent: (ctx: RunContext) => Promise<void>, id: Parameters<typeof forAgent>[1]) => async () => {
      await agent(forAgent(ctx, id));
      return {};
    };

  const text = new StateGraph(State)
    .addNode('message', async () => ({ urls: await nodes.message(forAgent(ctx, 'message')) }))
    .addNode('link', async (s) => {
      await nodes.link(forAgent(ctx, 'link'), s.urls);
      return {};
    })
    .addNode('noLink', () => {
      nodes.noLink(ctx);
      return {};
    })
    .addEdge(START, 'message')
    .addConditionalEdges('message', (s) => (s.urls.length ? 'link' : 'noLink'), ['link', 'noLink'])
    .addEdge('link', END)
    .addEdge('noLink', END)
    .compile();

  return new StateGraph(State)
    .addNode('planner', async () => ({ branches: await planner(forAgent(ctx, 'planner')) }))
    .addNode('text', text)
    .addNode('payment', run(nodes.payment, 'payment'))
    .addNode('media', run(nodes.media, 'media'))
    .addNode('voice', run(nodes.voice, 'voice'))
    .addNode('intel', run(nodes.intel, 'intel'))
    .addNode('reconciler', run(nodes.reconciler, 'reconciler'))
    .addNode('summary', run(nodes.summary, 'summary'))
    .addEdge(START, 'planner')
    .addConditionalEdges('planner', (s) => (s.branches.length ? s.branches : ['intel' as const]), [
      ...AFTER_PLANNING,
    ])
    .addEdge('text', 'intel')
    .addEdge('payment', 'intel')
    .addEdge('media', 'intel')
    .addEdge('voice', 'intel')
    .addEdge('intel', 'reconciler')
    .addEdge('reconciler', 'summary')
    .addEdge('summary', END)
    .compile();
}

export async function runGraph(ctx: RunContext): Promise<void> {
  await buildGraph(ctx).invoke({}, ctx.signal ? { signal: ctx.signal } : {});
}
