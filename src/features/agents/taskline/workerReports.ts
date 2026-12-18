type Entry = { at: string; text: string; public?: boolean };
export function workerEvents(history: readonly Entry[]) {
  return history.flatMap(({at,text,public:visible},index) => {
    if (visible === false || !Number.isFinite(Date.parse(at))) return [];
    const m = /^\[Agent ([a-z][a-z0-9_-]{1,44})\] (Working|Checking|Done|Blocked|Queued|Failed|Stopped) \| ([A-Z0-9]+) \| ([^|\n]+) \| ([^|\n]+)\n([\s\S]+)$/.exec(text);
    if (!m) return [];
    const [,id,state,lane,model,task,detail] = m;
    return [{id:id!,state:state!,lane:lane!,model:model!,task:task!,detail:detail!,at,index}];
  }).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||b.index-a.index);
}

export type WorkerEvent = ReturnType<typeof workerEvents>[number];
export function statusOf(row:WorkerEvent, now:number) {
  if (!["Working","Checking"].includes(row.state)) return row.state;
  return now-Date.parse(row.at)>900000 ? "Stale" : row.state;
}

export function workersOf(events: WorkerEvent[], now:number) {
  const map = new Map<string,WorkerEvent[]>();
  for(const event of events) {
    if (!map.has(event.id)) map.set(event.id,[]);
    map.get(event.id)!.push(event);
  }
  return Array.from(map.values(),logs=>{
    const row=logs[0]!,status=statusOf(row,now);
    return {...row,logs,status,busy:status==="Working"||status==="Checking"};
  }).sort((a,b)=>Number(b.busy)-Number(a.busy));
}

export function teamSummary(team: ReturnType<typeof workersOf>) {
  const live = team.filter(t => t.busy);
  const pending = team.filter(t => t.status === "Queued");
  const trouble = team.filter(t => ["Blocked", "Failed", "Stale"].includes(t.status));
  const opus = live.filter(t => /opus/i.test(t.model)).length;
  const neon = live.some(t => /neon/i.test(t.model));
  return { active: live.length, opus, neon, waiting: pending.length, trouble: trouble.length,
    title: [neon ? "Neon active" : "Neon idle", opus ? "Opus × " + opus : "Opus idle",
      live.length + " working", pending.length + " queued", trouble.length + " need attention"].join(" · ") };
}
