import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { openBrain } from './brain.js';
import { createChat, normalizeMessages, readConfig } from './chat.js';

const publicRoot = new URL('../public/', import.meta.url);
const mimeTypes = new Map(Object.entries({
    html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json',
    png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg',
}));

function sendJson(res, status, payload) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(payload));
}

async function readJson(req) {
    let length = 0;
    const chunks = [];
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        length += chunk.length;
        if (length > 80_000) return { tooLarge: true };
        chunks.push(chunk);
    }
    return { data: JSON.parse(Buffer.concat(chunks).toString('utf8')) };
}

const digest = (value) => createHash('sha256').update(String(value)).digest();
const text = (value, max) => typeof value === 'string' && value.trim() && value.trim().length <= max;

export function createHandler(chat, { brain, adminToken } = {}) {
    const isAdmin = (req) => Boolean(adminToken)
        && timingSafeEqual(digest(req.headers.authorization), digest(`Bearer ${adminToken}`));

    return async (req, res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        const pathname = req.url.split('?')[0];
        const api = { '/api/chat': 'POST', '/api/rate': 'POST', '/api/admin/knowledge': 'GET, POST' }[pathname];
        if (api) {
            if (pathname !== '/api/chat' && !brain) return sendJson(res, 404, { error: 'Learning is off.' });
            if (pathname === '/api/admin/knowledge' && !isAdmin(req)) {
                return sendJson(res, 401, { error: 'Admin token required.' });
            }
            if (pathname === '/api/admin/knowledge' && req.method === 'GET') {
                return sendJson(res, 200, { knowledge: brain.data.knowledge });
            }
            if (req.method !== 'POST') {
                res.setHeader('Allow', api);
                return sendJson(res, 405, { error: 'Use POST.' });
            }
            if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
                return sendJson(res, 415, { error: 'Send application/json.' });
            }

            let input;
            try {
                input = await readJson(req);
            } catch {
                return sendJson(res, 400, { error: 'Invalid JSON.' });
            }
            if (input.tooLarge) {
                res.setHeader('Connection', 'close');
                return sendJson(res, 413, { error: 'Request is too large.' });
            }
            const { data } = input;

            if (pathname === '/api/rate') {
                if (typeof data?.id !== 'string' || ![1, -1].includes(data.rating)) {
                    return sendJson(res, 422, { error: 'Send a reply id and a rating of 1 or -1.' });
                }
                return await brain.rate(data.id, data.rating)
                    ? sendJson(res, 200, { rated: data.rating })
                    : sendJson(res, 404, { error: 'Reply not found.' });
            }

            if (pathname === '/api/admin/knowledge') {
                const valid = text(data?.question, 300)
                    && ['suggested', 'approved', 'rejected'].includes(data.status)
                    && (data.answer === null || text(data.answer, 2000))
                    && !(data.status === 'approved' && !data.answer)
                    && (data.id === undefined || typeof data.id === 'string');
                if (!valid) return sendJson(res, 422, { error: 'Send a question, a status and an answer when approving.' });
                const item = await brain.review({
                    id: data.id, question: data.question.trim(), answer: data.answer?.trim() ?? null, status: data.status,
                });
                return item ? sendJson(res, 200, item) : sendJson(res, 409, { error: 'Unknown id or duplicate question.' });
            }

            const messages = normalizeMessages(data?.messages);
            if (!messages) {
                return sendJson(res, 422, { error: 'Send alternating user and assistant messages ending with a user message.' });
            }
            return sendJson(res, 200, await chat(messages));
        }

        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.setHeader('Allow', 'GET, HEAD');
            return sendJson(res, 405, { error: 'Use GET or HEAD.' });
        }

        const path = pathname === '/' ? '/index.html' : pathname;
        const type = mimeTypes.get(path.split('.').at(-1));
        if (type && /^\/(?:[\w-]+\/)*[\w-]+\.[a-z]+$/.test(path)) {
            try {
                const body = await readFile(new URL(path.slice(1), publicRoot));
                res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
                return res.end(req.method === 'HEAD' ? undefined : body);
            } catch (error) {
                if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
                    return sendJson(res, 500, { error: 'Could not read this file.' });
                }
            }
        }
        return sendJson(res, 404, { error: 'Page not found.' });
    };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
    const envFile = fileURLToPath(new URL('../.env', import.meta.url));
    if (existsSync(envFile)) process.loadEnvFile(envFile);
    const config = readConfig(process.env);
    const brain = await openBrain(process.env.DATA_FILE || fileURLToPath(new URL('../data/brain.json', import.meta.url)));
    const chat = createChat(config, {
        brain,
        onError: (error) => console.error('AI request failed:', error.message),
    });
    const host = process.env.HOST || '127.0.0.1';
    const port = Number(process.env.PORT || 3000);
    createServer(createHandler(chat, { brain, adminToken: process.env.ADMIN_TOKEN })).listen(port, host, () => {
        console.log(`Sprite Companion running at http://${host}:${port} (AI: ${config.provider}, ${brain.data.knowledge.length} learned entries)`);
    });
}
