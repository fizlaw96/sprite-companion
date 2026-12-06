const list = document.querySelector('#list');
const status = document.querySelector('#status');
const token = document.querySelector('#token');

async function api(body) {
    const response = await fetch('./api/admin/knowledge', {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token.value}`, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
}

function field(tag, value, label) {
    const element = document.createElement(tag);
    element.value = value ?? '';
    element.setAttribute('aria-label', label);
    if (tag === 'textarea') element.rows = 3;
    return element;
}

function row(entry = { question: '', answer: '', status: 'suggested' }) {
    const item = document.createElement('li');
    const meta = document.createElement('p');
    meta.textContent = entry.id ? `${entry.status} · used ${entry.timesUsed}×` : 'New entry';
    const question = field('input', entry.question, 'Question');
    const answer = field('textarea', entry.answer, 'Answer');
    const buttons = ['approved', 'rejected'].map((next) => {
        const button = document.createElement('button');
        Object.assign(button, { type: 'button', textContent: next === 'approved' ? 'Approve' : 'Reject' });
        button.addEventListener('click', async () => {
            try {
                await api({ ...(entry.id && { id: entry.id }), question: question.value, answer: answer.value.trim() || null, status: next });
                await load();
            } catch (error) {
                status.textContent = error.message;
            }
        });
        return button;
    });
    item.append(meta, question, answer, ...buttons);
    return item;
}

async function load() {
    try {
        const { knowledge } = await api();
        const order = { suggested: 0, approved: 1, rejected: 2 };
        knowledge.sort((a, b) => order[a.status] - order[b.status] || b.updatedAt - a.updatedAt);
        list.replaceChildren(row(), ...knowledge.map((entry) => row(entry)));
        status.textContent = `${knowledge.filter((entry) => entry.status === 'suggested').length} waiting for review.`;
    } catch (error) {
        status.textContent = error.message;
    }
}

document.querySelector('#login').addEventListener('submit', (event) => {
    event.preventDefault();
    load();
});
