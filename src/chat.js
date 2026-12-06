import { MATCH } from './brain.js';
import { profile } from './profile.js';

export function readConfig(env) {
    const provider = env.AI_PROVIDER || 'off';
    if (!['off', 'ollama'].includes(provider)) {
        throw new Error('AI_PROVIDER must be off or ollama.');
    }

    const model = env.AI_MODEL || 'qwen3:4b';
    const baseUrl = env.AI_BASE_URL || 'http://127.0.0.1:11434';
    const timeout = Number(env.AI_TIMEOUT_MS || 60_000);
    if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 300_000) {
        throw new Error('AI_TIMEOUT_MS must be between 1 and 300000.');
    }

    if (provider !== 'off') {
        const url = new URL(baseUrl);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
            throw new Error('AI_BASE_URL must be an HTTP(S) base URL without credentials, a query or a fragment.');
        }
    }

    return { provider, model, baseUrl: baseUrl.replace(/\/+$/, ''), timeout };
}

export function normalizeMessages(input) {
    if (!Array.isArray(input) || input.length < 1 || input.length > 11 || input.length % 2 === 0) {
        return null;
    }
    const messages = [];
    for (const [index, message] of input.entries()) {
        const role = index % 2 === 0 ? 'user' : 'assistant';
        const content = typeof message?.content === 'string' ? message.content.trim() : '';
        if (message?.role !== role || !content || content.length > (role === 'user' ? 1000 : 2000)) {
            return null;
        }
        messages.push({ role, content });
    }
    return messages;
}

export function createChat(config, { fetcher = fetch, onError = () => {}, brain } = {}) {
    async function answer(messages, learned) {
        if (learned[0]?.score >= MATCH) {
            await brain.used([learned[0].item]);
            return { reply: learned[0].item.answer, source: 'knowledge' };
        }
        if (config.provider === 'off') return null;

        const system = [
            `You are ${profile.name}.`,
            profile.purpose,
            profile.personality,
            `Reference facts: ${profile.facts}`,
            ...(learned.length ? [
                'Answers the team approved for similar questions. Prefer them when they fit:',
                JSON.stringify(learned.map(({ item }) => ({ question: item.question, answer: item.answer }))),
            ] : []),
            'Be honest about uncertainty. Return a short plain-text reply.',
        ].join('\n');

        try {
            const response = await fetcher(`${config.baseUrl}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: config.model,
                    stream: false,
                    think: false,
                    keep_alive: '30m',
                    options: { num_predict: 250 },
                    messages: [{ role: 'system', content: system }, ...messages],
                }),
                signal: AbortSignal.timeout(config.timeout),
                redirect: 'error',
            });
            if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
            const reply = (await response.json())?.message?.content;
            if (typeof reply !== 'string' || !reply.trim()) throw new Error('Ollama returned an empty reply');
            if (learned.length) await brain.used(learned.map(({ item }) => item));
            return { reply: reply.trim().slice(0, 2000), source: 'ollama' };
        } catch (error) {
            onError(error);
            return null;
        }
    }

    return async (messages) => {
        const question = messages.at(-1).content;
        const result = await answer(messages, brain?.relevant(question) ?? []);
        if (!result) {
            await brain?.suggest(question); // so the admin can teach it the answer
            return { reply: profile.fallback, source: 'fallback' };
        }
        return brain ? { ...result, id: await brain.remember(question, result.reply, result.source) } : result;
    };
}
