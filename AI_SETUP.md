# 2.17 AI Backend Setup

The frontend never stores secret API keys.

Put your OpenAI key only here:

```text
backend/.env
```

Example `backend/.env`:

```env
PORT=8787
OPENAI_API_KEY=your_openai_key_here
OPENAI_MODEL=gpt-4.1-mini
NEWS_API_KEY=your_newsapi_key_here
RSS_FEEDS=https://feeds.bbci.co.uk/news/world/rss.xml,https://www.nasa.gov/news-release/feed/,https://www.atlasobscura.com/feeds/latest
SOURCE_REFRESH_INTERVAL_MS=86400000
MOCK_MODE=false
REAL_API_MODE=true
RATE_LIMIT_WINDOW_MS=3600000
RATE_LIMIT_MAX_REQUESTS=25
```

Mock mode, no API key needed:

```env
MOCK_MODE=true
REAL_API_MODE=false
```

Real OpenAI mode:

```env
MOCK_MODE=false
REAL_API_MODE=true
OPENAI_API_KEY=sk-...
```

Run only the backend for the static platform:

```text
start-platform-backend.cmd
```

Or from a terminal:

```powershell
cd backend
npm.cmd install
npm.cmd start
```

Check backend:

```text
http://localhost:8787/health
```

Story generation endpoint:

```text
POST http://localhost:8787/api/generate-story
```

Source Archive endpoints:

```text
GET  http://localhost:8787/api/sources
POST http://localhost:8787/api/sources/refresh
POST http://localhost:8787/api/generate-from-source
```

The Source Archive refreshes once per day while the backend is running. You can also refresh it from the platform button or by calling `/api/sources/refresh`.

Important for sources:

- The backend stores only metadata: title, source name, original URL, published date, snippet, image URL, language, tags, AI summary, and a 2.17 story angle.
- It does not copy or store full copyrighted article text.
- Generated stories must stay marked as fiction: "Inspired by a real source" / "Fictional story based on source material".
- `NEWS_API_KEY` is optional. RSS feeds and local fallback still work without it.

Frontend flow:

1. Open `platform/index.html`.
2. Run the backend.
3. Fill the generator form.
4. Press “Создать историю” / “Generate story”.
5. If OpenAI is configured, the backend calls OpenAI Responses API.
6. If the backend or OpenAI fails, the frontend keeps local fallback mode.

Important:

- Do not put `OPENAI_API_KEY` into `platform/app.js`.
- Do not put keys into mobile app code.
- Keep keys only in `backend/.env`.
