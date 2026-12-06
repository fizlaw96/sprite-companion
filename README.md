# Sprite Companion

An animated AI companion you can put on your own website. It runs a local AI with [Ollama](https://ollama.com), so it needs no AI API key, and it keeps learning from answers you approve. It comes with Mochi, an original pixel sprite with idle, thinking, talking and celebration animations, and you can swap in your own character.

![Mochi sprite preview showing idle, thinking, talking and celebration](docs/mochi-preview.gif)

It is plain JavaScript with no npm dependencies. You need either Docker, or Node.js 20.12+ with Ollama.

## Two ways to set it up

| | Best for | How |
| --- | --- | --- |
| **A. With an AI assistant (recommended)** | Anyone, even if you have never used Docker or nginx | Paste the prompts below into an AI tool that can work on your computer |
| **B. Manually** | People who prefer to type each command themselves | Follow steps [1](#1-try-it-on-your-computer)–[6](#6-teach-it) |

### A. Let an AI assistant do it

Use an AI tool that can **read files and run commands on your computer**, such as [Claude Code](https://claude.com/claude-code), [OpenAI Codex](https://openai.com/codex) or a similar coding agent. A chat-only window such as claude.ai or chatgpt.com in the browser cannot run the commands for you, so it can only explain them.

1. Clone the repo (or download the ZIP and unzip it):

   ```bash
   git clone https://github.com/fizlaw96/sprite-companion.git
   cd sprite-companion
   ```

2. Open the `sprite-companion` folder in your AI tool, for example run `claude` in that folder.
3. Paste the prompts below one at a time. Fill in the parts in `[brackets]` first.
4. Read each command before you allow it. The AI should ask before installing software or changing your web server.

**Prompt 1: run it on my computer**

```text
Read README.md in this folder. Set up Sprite Companion on my computer, following section 1 of the README.
- Check whether Docker is installed and running. If it is, use Docker. If not, tell me and ask whether to install Docker or use Node.js with Ollama instead.
- Create .env from .env.example and set ADMIN_TOKEN to a random value. Do not show the token in the chat; tell me which file it is in.
- Start it, wait until the AI model has finished downloading, then send one test message to http://127.0.0.1:3000/api/chat and show me the reply.
- If anything fails, use the Troubleshooting table in the README before trying something else.
```

**Prompt 2: give it my own character** (skip this to keep Mochi)

```text
Follow sections 4 and 5 of README.md to replace Mochi with my own character.
- My character is called [name]. It helps visitors with [what it should help with], and talks in a [friendly / formal / playful] way.
- Facts it should know: [opening hours, prices, links, anything visitors ask about].
- My sprite images are in [folder path]. Each frame is [width] × [height] pixels. [Describe which file is idle, thinking and talking.]
  If I have no sprite yet, keep Mochi's images and only change the name and personality.
- Measure each image to work out columns, rows and frames, and write the manifest. Do not guess the sizes.
- Point public/index.html at the new manifest, restart, and tell me when I can preview it in the browser.
```

**Prompt 3: put it on my website**

```text
Follow sections 2 and 3 of README.md to add the companion to my website.
- My website is [https://my-site.com]. It runs on [a VPS with nginx / a VPS with Caddy / I don't know].
- I connect to the server with [ssh user@server-ip / I don't know].
- The page(s) where the companion should appear: [file path or template, e.g. resources/views/layouts/app.blade.php].
Before changing the server, show me the plan and wait for my OK. Back up any web server config before you edit it, and test it (for example nginx -t) before reloading.
At the end, open https://[my-site.com]/companion/ to check it works, and tell me how to open the admin page.
```

If your website is on shared hosting or a website builder (for example Wix or Squarespace) with no server access, the AI will tell you the chat cannot run there. You need a small VPS for the companion (see [step 2](#2-put-it-on-your-server)).

### B. Do it manually

Follow the steps below.

**Contents:** [Try it](#1-try-it-on-your-computer) · [Put it on your server](#2-put-it-on-your-server) · [Add it to your website](#3-add-it-to-your-website) · [Make your own sprite](#4-make-your-own-sprite) · [Give it your character's personality](#5-give-it-your-characters-personality) · [Teach it](#6-teach-it) · [Troubleshooting](#troubleshooting)

## 1. Try it on your computer

```bash
git clone https://github.com/fizlaw96/sprite-companion.git
cd sprite-companion
cp .env.example .env
```

Open `.env` and set `ADMIN_TOKEN` to a long random string, for example the output of `openssl rand -hex 24`.

**With Docker** (easiest):

```bash
docker compose up -d
```

The first start downloads the AI model (about 2.5 GB), so it takes a few minutes. Follow it with `docker compose logs -f ollama-pull`.

**Without Docker:** [install Ollama](https://ollama.com/download), then:

```bash
ollama pull qwen3:4b
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and say hi. With `AI_PROVIDER=off` in `.env`, it runs without the AI and only uses answers you approved.

On a Mac, Docker's Ollama can only use the CPU. For faster replies, install Ollama natively and add `AI_BASE_URL=http://host.docker.internal:11434` to `.env`.

## 2. Put it on your server

You need a VPS or server that can run Docker. Shared hosting that only serves static files can show the sprite but cannot run the chat. A 4 GB RAM server can run `qwen3:4b` on the CPU. To make replies faster, use `AI_MODEL=qwen3:1.7b` in `.env`.

1. Install Docker on the server, then clone the repo and fill in `.env` as in step 1.
2. Run `docker compose up -d`. The companion now listens on `127.0.0.1:3000`, on the server only.
3. Make it reachable from your website through your web server (step 3).

Models and everything the companion learns are kept in Docker volumes (`ollama` and `brain`), so they survive restarts and updates. To update later:

```bash
git pull
docker compose up -d --build
```

## 3. Add it to your website

The browser must talk to the companion through your own domain, so your web server forwards a path such as `/companion/` to it.

**nginx**: add this inside your site's `server { … }` block, then run `sudo nginx -t && sudo systemctl reload nginx`:

```nginx
location /companion/ {
    proxy_pass http://127.0.0.1:3000/;
    proxy_read_timeout 180s;  # the first reply can be slow while the model loads
}
```

**Caddy**: add this inside your site block:

```caddy
handle_path /companion/* {
    reverse_proxy 127.0.0.1:3000
}
```

Check it: `https://your-site.com/companion/` should show the demo page.

Then paste this snippet before `</body>` on any page where the companion should appear:

```html
<div id="companion" style="position: fixed; right: 1rem; bottom: 1rem; width: 240px; padding: .75rem;
     font: 14px system-ui, sans-serif; background: #fff; border: 1px solid #ccc; border-radius: 12px; z-index: 1000">
  <div id="companion-sprite" style="width: 96px; margin: auto" aria-hidden="true"></div>
  <p id="companion-reply" role="status" aria-live="polite"></p>
  <form id="companion-form">
    <label for="companion-message">Ask me anything</label>
    <input id="companion-message" maxlength="1000" required style="width: 100%; box-sizing: border-box">
    <button type="submit">Send</button>
  </form>
</div>
<script type="module">
  import { mountSprite } from '/companion/sprite.js';

  const sprite = await mountSprite(document.querySelector('#companion-sprite'), '/companion/sprites/mochi.json');
  const form = document.querySelector('#companion-form');
  const input = document.querySelector('#companion-message');
  const reply = document.querySelector('#companion-reply');
  const history = [];

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const question = { role: 'user', content: input.value.trim() };
    if (!question.content) return;
    input.value = '';
    reply.textContent = '…';
    sprite.play('thinking');
    try {
      const response = await fetch('/companion/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...history, question] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      reply.textContent = result.reply;
      if (result.source === 'fallback') return sprite.play('idle');
      history.push(question, { role: 'assistant', content: result.reply });
      history.splice(0, history.length - 10);  // the API accepts up to 5 earlier exchanges
      sprite.play('talking');
      setTimeout(() => sprite.play('idle'), 1300);
    } catch {
      reply.textContent = 'Sorry, I could not answer just now.';
      sprite.play('idle');
    }
  });
</script>
```

Change the style to fit your site. To use your own character, change `/companion/sprites/mochi.json` to your manifest (step 4). To add 👍/👎 buttons, which help it learn faster, copy `addRating` from [public/demo.js](public/demo.js) and call it with `result.id` after each reply.

Using React, Vue or Next.js? Call `mountSprite` after the element exists, for example in `useEffect`, and call `sprite.destroy()` when the component unmounts. See the [integration guide](docs/integration.md) for the full API.

## 4. Make your own sprite

You need one transparent PNG per animation, laid out as a grid of frames.

1. **Draw the character.** Any editor that exports PNG with transparency works, for example [Aseprite](https://www.aseprite.org), [LibreSprite](https://libresprite.github.io) or [Piskel](https://www.piskelapp.com) (free, in the browser). Pick one frame size and keep it for every animation, for example 32 × 32 or 64 × 64 pixels for pixel art, or 256 × 256 for drawn art.
2. **Animate the clips.** You need `idle` at minimum. The companion also uses `thinking` while it waits for the AI and `talking` after a reply. Missing clips fall back to `idle`, so a single still image is enough to start. Keep the feet on the same line in every frame, or the character will jump.
3. **Export each clip as a sprite sheet.** Frames are packed left to right, then top to bottom, in equal cells with no gaps or margins. Four 32 × 32 frames in one row make a 128 × 32 image. Use a short name with no spaces, for example `fox-idle.png`.
4. **Copy the files** into `public/sprites/`, for example `public/sprites/fox-idle.png`.
5. **Write a manifest**, for example `public/sprites/fox.json`:

   ```json
   {
     "name": "Fox",
     "pixelArt": true,
     "animations": {
       "idle":     { "file": "fox-idle.png",     "columns": 4, "rows": 1, "frames": 4, "width": 32, "height": 32, "fps": 4 },
       "thinking": { "file": "fox-thinking.png", "columns": 4, "rows": 1, "frames": 4, "width": 32, "height": 32, "fps": 5 },
       "talking":  { "file": "fox-talking.png",  "columns": 4, "rows": 1, "frames": 4, "width": 32, "height": 32, "fps": 8 }
     }
   }
   ```

   `columns` × `width` must equal the image width, and `rows` × `height` the image height. Set `pixelArt` to `true` for pixel art so it stays crisp when enlarged. All fields are listed in the [sprite guide](docs/sprites.md).
6. **Preview it.** In [public/index.html](public/index.html), set `data-manifest="./sprites/fox.json"` and open the demo. Use the buttons to check each animation.
7. **Use it on your site.** In the snippet, change the manifest path to `/companion/sprites/fox.json`. With Docker, run `docker compose up -d --build` so the new files are copied into the container.

## 5. Give it your character's personality

Edit [src/profile.js](src/profile.js):

| Field | What to write |
| --- | --- |
| `name` | The character's name. Use the same name as the manifest. |
| `purpose` | What it helps visitors with, for example "Help visitors find products and answer questions about delivery." |
| `personality` | How it talks. The default tells it to answer in the visitor's language. |
| `facts` | Facts about your site that it should know, such as opening hours, prices and links. It only knows what you write here and what you approve in step 6. |
| `fallback` | What it says when the AI is not available. |

Then restart: `docker compose up -d --build`, or stop `npm start` and run it again.

## 6. Teach it

Nothing it learns reaches visitors until you approve it:

1. Every reply is saved with an id, and visitors can rate it 👍 or 👎.
2. A 👍 offers the reply as a suggested answer. A 👎, or a question the AI could not answer, becomes a suggestion for you to write.
3. Open `/companion/admin.html` on your site (or `/admin.html` locally), enter your `ADMIN_TOKEN`, then edit the answer and choose **Approve** or **Reject**. You can also add your own questions and answers there.
4. When a visitor asks something close to an approved question, it answers straight from what it learned, even when the AI is down. For looser matches, the approved answers are given to the AI as context.

The server keeps the latest 2,000 questions and replies so it can learn. Tell your visitors in your privacy notice. To forget everything, run `docker compose down` and then `docker volume rm sprite-companion_brain`. Without Docker, delete `data/brain.json`.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| The sprite does not show | Open the manifest URL (`/companion/sprites/…json`) in the browser. Check the image names and that `columns` × `width` matches the image size. |
| It always gives the fallback reply | Run `docker compose logs companion`. If the model is still downloading, check `docker compose logs ollama-pull`. |
| The first reply times out | The model is loading. Wait and try again, set `AI_TIMEOUT_MS=180000` in `.env`, or use the smaller `qwen3:1.7b`. |
| `/companion/` returns 502 | The companion is not running. Check with `docker compose ps`. |
| The admin page says "Admin token required" | The token does not match `ADMIN_TOKEN` in `.env`. After changing `.env`, run `docker compose up -d` again (a plain restart keeps the old value). |

Before opening the server to the public, serve it over HTTPS and add rate limits in your web server. The [integration guide](docs/integration.md) has API details and hosting notes.

## Development

Run `npm test` for the sprite, chat and learning checks. `.env` and `data/` stay on your machine and are ignored by Git.

## License

[MIT](LICENSE).
