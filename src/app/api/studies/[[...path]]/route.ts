import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { addStudyMember, assignStudyTeam, changeStudy, createStudy, grantableStudyRoles, inviteInfo, joinStudy, listStudies, participantView, studyEvidence, withdraw } from '@/studies/service';
import { rowsToCsv, StudyError, withdrawalReasons } from '@/studies/policy';
import { ServiceError } from '@/lib/error-utils';
import { studyJoinV2Schema, studyProtocolSchema } from '@/studies/protocol';
import { authenticateAccountAgent, hasScope } from '@/lib/agent-auth';
import { checkKeyRateLimit } from '@/lib/rate-limit';
import { canHostStudy, dispatchResearch, dispatchResearchData, type ResearchAction } from '@cloud/research';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path?: string[] }> };
const headers = { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' };
const json = (value: unknown, status = 200) => Response.json(value, { status, headers });
const researchActions: Record<string, readonly ResearchAction[]> = {
  GET: ['publish-status', 'receipts', 'reviewer-export', 'registries', 'report'],
  POST: ['lock', 'approve', 'approve-mainnet', 'pause', 'resume', 'enrolment-open', 'enrolment-close', 'collection-close', 'deviations', 'report', 'report-publish', 'stop', 'registries'],
};

async function body(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) throw new StudyError('Cross-origin mutation rejected', 403);
  const text = await request.text();
  if (text.length > 24000) throw new StudyError('Protocol too large', 413);
  try { return JSON.parse(text); } catch { throw new StudyError('Invalid JSON'); }
}

async function handle(request: Request, context: Context) {
  try {
    const path = (await context.params).path ?? [];
    const [id, resource] = path;
    if (path.length > 2) throw new StudyError('Not found', 404);
    const action = researchActions[request.method]?.find(candidate => candidate === resource);
    const user = await getAuthenticatedUser();
    let userId: string;
    let actor: { kind: 'human' | 'agent'; apiKeyId?: string | null } | undefined;
    if (user) {
      userId = user.id;
    } else if (id && action) {
      // Verified API-key identity: an agent acts as its owning account, never as a claimed id.
      const agent = await authenticateAccountAgent(request);
      if (!agent) return json({ error: 'Unauthorized' }, 401);
      if (!hasScope(agent, request.method === 'GET' ? 'research:read' : 'research:write')) {
        return json({ error: 'API key lacks the required research scope' }, 403);
      }
      const limited = await checkKeyRateLimit(agent.apiKeyId, agent.rateLimitPerMinute);
      if (!limited.allowed) {
        const response = json({ error: 'Rate limit exceeded' }, 429);
        response.headers.set('Retry-After', String(limited.resetSeconds));
        return response;
      }
      userId = agent.userId;
      actor = { kind: 'agent', apiKeyId: agent.apiKeyId };
    } else {
      return json({ error: 'Unauthorized' }, 401);
    }
    if (id && action) {
      if (request.method === 'POST') {
        const origin = request.headers.get('origin');
        if (origin && origin !== new URL(request.url).origin) throw new StudyError('Cross-origin mutation rejected', 403);
      }
      // A4 report and reviewer-export actions stay on the verified actor identity resolved above.
      if (resource === 'report' || resource === 'report-publish' || resource === 'reviewer-export') {
        return await dispatchResearchData({ resource: resource as 'report' | 'report-publish' | 'reviewer-export', studyId: id, userId, request, actor });
      }
      return await dispatchResearch({ action: action as Exclude<ResearchAction, 'report-publish'>, studyId: id, userId, request, actor });
    }
    if (request.method === 'GET') {
      if (id === 'hosting' && !resource) return json({ available: canHostStudy() });
      if (!id) return json(await listStudies(userId));
      if (id === 'schema' && !resource) return json(z.toJSONSchema(studyProtocolSchema));
      if (id === 'join' && resource) return json(await inviteInfo(resource));
      if (resource === 'participation') return json(await participantView(userId, id));
      const evidence = await studyEvidence(userId, id);
      if (!resource) return json(evidence);
      if (resource === 'protocol') return json({ name: evidence.study.name, protocol: evidence.study.protocol, protocolHash: evidence.study.protocolHash });
      if (resource === 'export') {
        const format = new URL(request.url).searchParams.get('format');
        if (format === 'csv') return new Response(rowsToCsv(evidence.rows), { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="study-observations.csv"' } });
        const { joinCode: _joinCode, role: _role, ...packet } = evidence;
        void _joinCode; void _role;
        return new Response(JSON.stringify(packet, null, 2), { headers: { ...headers, 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="study-evidence.json"' } });
      }
    }
    if (request.method === 'POST') {
      const data = await body(request);
      if (!id) {
        const parsed = z.object({ name: z.string().trim().min(1).max(100), protocol: z.unknown() }).strict().parse(data);
        return json(await createStudy(userId, parsed.name, parsed.protocol), 201);
      }
      if (id === 'join' && resource) {
        // The study's protocol version decides the body shape inside joinStudy; both shapes are strict here.
        const parsed = z.union([z.object({ protocolHash: z.string().length(64), accepted: z.literal(true) }).strict(), studyJoinV2Schema]).parse(data);
        return json(await joinStudy(userId, resource, 'lockCommitment' in parsed ? parsed : parsed.protocolHash, parsed.accepted), 201);
      }
      if (resource === 'withdraw') { const parsed = z.object({ reason: z.enum(withdrawalReasons).optional() }).strict().parse(data); return json(await withdraw(userId, id, parsed.reason)); }
      if (resource === 'members') {
        const parsed = z.object({ userId: z.string().min(1).max(200), action: z.enum(['grant', 'revoke']).default('grant'), role: z.enum(grantableStudyRoles).default('ANALYST') }).strict().parse(data);
        return json(await addStudyMember(userId, id, parsed.userId, parsed.action, parsed.role));
      }
      if (resource === 'team') {
        const parsed = z.object({ sponsorId: z.string().min(1).max(200), coordinatorId: z.string().min(1).max(200) }).strict().parse(data);
        return json(await assignStudyTeam(userId, id, parsed.sponsorId, parsed.coordinatorId));
      }
      if (!resource) {
        const parsed = z.object({ action: z.enum(['recruit', 'close']) }).strict().parse(data);
        return json(await changeStudy(userId, id, parsed.action));
      }
    }
    return json({ error: 'Not found' }, 404);
  } catch (error) {
    if (error instanceof ServiceError) return json({ error: error.message }, error.status);
    if (error instanceof StudyError) return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError) return json({ error: 'Invalid study input', issues: error.issues.map(issue => ({ path: issue.path, message: issue.message })) }, 400);
    // Avoid logging sensitive protocol text, outcomes, or database query arguments.
    return json({ error: 'Study service unavailable. Please try again.' }, 503);
  }
}

export const GET = handle;
export const POST = handle;
