export type ResearchAction = 'lock' | 'approve' | 'approve-mainnet' | 'pause' | 'resume' | 'publish-status' | 'receipts' | 'enrolment-open' | 'enrolment-close' | 'collection-close' | 'deviations' | 'report' | 'report-publish' | 'stop' | 'reviewer-export' | 'registries';
export type ResearchRequest = { action: ResearchAction; studyId: string; userId: string; request: Request; actor?: ReportActor };
export type ReportActor = { kind: 'human' | 'agent'; apiKeyId?: string | null };
export type ResearchDataRequest = {
  resource: 'report' | 'report-publish' | 'reviewer-export';
  studyId: string;
  userId: string;
  request: Request;
  actor?: ReportActor;
};

export function canHostStudy(): boolean { return false; }

function unavailable(): Response {
  return Response.json({ error: 'Research hosting runs on Datalyst Cloud' }, { status: 501, headers: { 'Cache-Control': 'no-store, private' } });
}

export async function dispatchResearch(_input: ResearchRequest): Promise<Response> {
  void _input;
  return unavailable();
}
export async function dispatchResearchData(_input: ResearchDataRequest): Promise<Response> {
  void _input;
  return unavailable();
}

/** The self-host stub has no report pipeline, so a withdrawal has nothing to rebuild. */
export async function onParticipantWithdrawal(_tx: unknown, _studyId: string): Promise<void> {
  void _tx; void _studyId;
}
