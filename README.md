# 2:17

## Current web studio

[Open the live 2:17 studio](https://small-hours-listening-room.totpx.chatgpt.site/)

Create an English-language podcast from a case file or a personal story. Each podcast has an interactive board with photographs, sources and red threads. Your boards are saved under **My profile → My boards** in the same browser.

With Node.js 24.10 or later in the 24.x series, run these commands from the repository root.

```sh
cd web
npm ci
npm run build
npm start
```

Open [the local studio](http://127.0.0.1:4173/). The demo uses local fixtures and test payments. See the [web project and detailed setup](web/README.md) for optional voices, imports and the editorial desk.

## Original mobile prototype

2.17 is a minimal horror reading app for iOS and Android. The current direction is quiet, book-like, and functional: warm paper, graphite text, soft cards, subtle glitch on the intro, and a calm reader with page-style navigation.

## Current App Shape

- Splash / intro with a subtle glitch reveal.
- Home with three clear paths: Generate a Story, Find a Story Online, and My Library.
- Generator as a compact prompt builder: characters, plot, setting, tone, age level, ending, mood, and language.
- Internet finder that turns a search topic into story cards with source links.
- Reader with large serif text, progress, bookmark, read aloud, translate, and sleep timer controls.
- Library for saved and generated stories.
- Light theme by default, with night modes available from preferences.

## AI Modes

The mobile app never stores an OpenAI API key.

Configure generation in `src/config/aiConfig.ts`:

- `AI_MODE: 'mock'` works offline and creates a dynamic test story from the user's input.
- `AI_MODE: 'real'` sends requests to the backend endpoint `POST /api/generate-story`.

The backend reads `OPENAI_API_KEY` from environment variables and applies simple per-user usage limits.

## Run

From this folder:

```powershell
npm.cmd install
npm.cmd run backend
```

Then open a second terminal:

```powershell
npx.cmd expo start -c
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if plain `npm` is blocked by script policy.

## Local Checks

```powershell
npm.cmd run typecheck
node --check backend\server.js
```

This project targets Expo SDK 54.
