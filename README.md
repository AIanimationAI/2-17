# 2.17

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
