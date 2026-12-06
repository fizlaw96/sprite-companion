import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';

/** Share of the question's words a learned question must cover before it answers without the AI. */
export const MATCH = 0.6;
const MAX_REPLIES = 2000;

export const words = (text) => [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
const keyOf = (text) => text.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * What the companion learns: every reply is remembered so visitors can rate it,
 * a thumbs up, thumbs down or failed answer becomes a suggestion, and only knowledge an admin
 * approved is used in answers. Kept in one JSON file so a Docker volume holds it.
 * shortcut: whole file rewritten on each save, fine for a few thousand entries; move to SQLite past that.
 */
export async function openBrain(file) {
    let data = { knowledge: [], replies: [] };
    try {
        data = JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }

    let saving = Promise.resolve();
    const save = () => (saving = saving.catch(() => {}).then(async () => {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, JSON.stringify(data));
        await rename(`${file}.tmp`, file); // never leave a half-written brain behind
    }));

    async function suggest(question, answer = null) {
        const key = keyOf(question);
        // One suggestion per question; never bring back one the admin rejected.
        if (key.length < 6 || data.knowledge.some((item) => item.key === key)) return;
        data.knowledge.push({
            id: randomUUID(), key, question, answer, status: 'suggested', timesUsed: 0, updatedAt: Date.now(),
        });
        await save();
    }

    return {
        data,
        suggest,

        /** Approved entries that look relevant to the question, best first. */
        relevant(question, limit = 3) {
            const asked = words(question);
            if (!asked.length) return [];
            return data.knowledge
                .filter((item) => item.status === 'approved' && item.answer)
                .map((item) => {
                    const known = words(item.question);
                    const shared = known.filter((word) => asked.includes(word)).length;
                    return { item, score: shared / Math.max(1, Math.min(asked.length, known.length)) };
                })
                .filter((match) => match.score > 0)
                .sort((a, b) => b.score - a.score)
                .slice(0, limit);
        },

        async used(items) {
            items.forEach((item) => { item.timesUsed += 1; });
            await save();
        },

        async remember(question, reply, source) {
            const entry = { id: randomUUID(), question, reply, source, rating: 0, at: Date.now() };
            data.replies.push(entry);
            data.replies.splice(0, data.replies.length - MAX_REPLIES);
            await save();
            return entry.id;
        },

        /** A thumbs up offers the reply as an answer to approve; a thumbs down asks the admin to write one. */
        async rate(id, rating) {
            const reply = data.replies.find((entry) => entry.id === id);
            if (!reply) return false;
            const changed = reply.rating !== rating;
            reply.rating = rating;
            await save();
            if (changed && reply.source !== 'knowledge') {
                await suggest(reply.question, rating === 1 ? reply.reply : null);
            }
            return true;
        },

        /** Admin adds, edits, approves or rejects an entry. */
        async review({ id, question, answer, status }) {
            let item = id && data.knowledge.find((entry) => entry.id === id);
            if (id && !item) return null;
            if (!item) {
                if (data.knowledge.some((entry) => entry.key === keyOf(question))) return null;
                item = { id: randomUUID(), timesUsed: 0 };
                data.knowledge.push(item);
            }
            Object.assign(item, { key: keyOf(question), question, answer, status, updatedAt: Date.now() });
            await save();
            return item;
        },
    };
}
