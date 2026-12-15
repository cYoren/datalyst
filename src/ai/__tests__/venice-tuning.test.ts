import { describe, expect, it } from 'vitest';
import { OpenAICompatibleProvider } from '../providers/openai-compatible';

const reply = { choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }], usage: { prompt_tokens: 3, completion_tokens: 1 } };

async function bodyFor(baseUrl: string) {
    let body: Record<string, unknown> = {};
    const transport = (async (_u: unknown, init?: RequestInit) => { body = JSON.parse(String(init?.body)); return Response.json(reply); }) as typeof fetch;
    await new OpenAICompatibleProvider(baseUrl, 'k', 'p', transport).generateText({ modelId: 'm', messages: [{ role: 'user', content: 'hi' }] } as never);
    return body;
}

describe('Venice tuning', () => {
    it('turns reasoning off and drops the injected system prompt only for Venice', async () => {
        const v = await bodyFor('https://api.venice.ai/api/v1');
        expect(v.reasoning_effort).toBe('none');
        expect(v.venice_parameters).toEqual({ include_venice_system_prompt: false });
        const o = await bodyFor('https://api.openai.com/v1');
        expect(o).not.toHaveProperty('reasoning_effort');
        expect(o).not.toHaveProperty('venice_parameters');
    });
});
