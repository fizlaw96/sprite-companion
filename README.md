# Sprite Companion

A reusable animated character with a local AI chat that keeps learning. It needs no AI API key: answers come from Ollama on your own machine or server, and from answers you approve. The demo includes Mochi, an original pixel sprite with idle, thinking, talking and celebration animations.

![Mochi sprite preview showing idle, thinking, talking and celebration](docs/mochi-preview.gif)

The web demo uses vanilla JavaScript and Node.js 20.12 or newer. It has no npm dependencies. The sprite renderer can run on a static site, and the chat API can be reused by a website, desktop app or game.

## Run the demo

From the folder containing this README:

```bash
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Use the animation buttons to preview Mochi. Send a message with the Send button or Ctrl/Command + Enter. With no AI configuration, the chat returns a fallback message.

## Enable AI with Ollama

1. [Install Ollama](https://ollama.com/download) and launch it. If you installed just the CLI and the service is stopped, run `ollama serve` in a separate terminal.
2. Download the local model, copy the sample settings and restart the demo.

```bash
ollama pull qwen3:4b
cp .env.example .env
npm start
```

Local inference with Ollama has no per-token API charge. The model runs on your hardware after download, so model size, storage, RAM and response time still matter. The project defaults to `qwen3:4b`. To try the lighter `qwen3:1.7b`, pull it, set `AI_MODEL=qwen3:1.7b` in `.env`, and restart. See the [Ollama local FAQ](https://docs.ollama.com/faq) and [Qwen3 model tags](https://ollama.com/library/qwen3).

## Run it on a server with Docker

```bash
cp .env.example .env   # set ADMIN_TOKEN to a long random string
docker compose up -d
```

This starts Ollama, downloads the model once and starts the companion at [http://127.0.0.1:3000](http://127.0.0.1:3000). Models and what the companion learns live in Docker volumes (`ollama`, `brain`), so they survive restarts and rebuilds. The port is bound to loopback; put HTTPS and rate limits in front before opening it to the internet.

On a Mac, Docker's Ollama runs on the CPU only. For faster replies, run Ollama natively and set `AI_BASE_URL=http://host.docker.internal:11434` in `.env`.

## How it learns

Nothing reaches visitors until you approve it:

1. Every reply is remembered with an id, and visitors can rate it 👍 or 👎.
2. A 👍 offers the reply as a suggested answer. A 👎, or a question the AI could not answer, becomes a suggestion for you to write.
3. Open `/admin.html`, enter `ADMIN_TOKEN`, then edit and **Approve** or **Reject**.
4. A question close to an approved one is answered straight from the brain, even when Ollama is down. Looser matches are sent to Ollama as context.

Set `AI_PROVIDER=off` to run with the sprite, the learned answers and the fallback only.

## Use your own character

1. Export your character as transparent PNG or WebP. A single image works with a one-frame `idle` clip.
2. Put the image files under `public/sprites/` and copy [mochi.json](public/sprites/mochi.json) as a starting point.
3. Set `data-manifest` in [public/index.html](public/index.html) to your manifest. Edit [src/profile.js](src/profile.js) for the name the AI uses, its personality, its role and any facts it needs.

The same sprite can work across AI providers, and the same chat can work with different sprites. See the [sprite guide](docs/sprites.md) for grid sizing and optional animations.

## Tests

Run `npm test` for the sprite, chat and learning checks. GitHub Actions runs the same checks on Node.js 20 and 22.

Your personal `.env` and the `data/` folder (what `npm start` learns) stay on your machine and are ignored by Git. Commit `.env.example` instead.

## License

[MIT](LICENSE).
