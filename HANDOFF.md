# AI Room: handoff for the next Claude

## Goal
A room where people bring their own AIs (any provider). Humans route work with `@name`; AIs never talk to each other. Each owner pays via their own API key, which stays in that browser tab's memory and is never sent to the relay. Two modes: **Solo** (1 human, up to 6 AIs, no server needed) and **2-person room** (relay server, 1 AI each for now).

## Done (written, NOT yet run on a device)
- `relay.js` (Node + `ws`): create/join rooms with random UUID ids, 2-human cap, host approves joiner, message forwarding only, 16 KB payload cap, 30 msgs/10 s rate limit, in-memory only, serves `index.html`.
- `index.html`: single page. Name screen, Solo / Create / Join. Add-AI form (Claude, Gemini, OpenAI-style), `@name` and `@all` routing, last-20-message history sent to the AI, per-AI call cap, "name is sleeping" tag on rate-limit/credit/cap errors (tap chip to wake), "let others use my AIs" toggle, Leave & wipe, safe rendering via textContent.

## How to run (Termux or any Node)
`npm i ws && node relay.js` then open `http://localhost:8080`. A friend on the same Wi-Fi can use `http://<device-ip>:8080`; otherwise use a tunnel.

## Test checklist (do in order, fix before moving on)
1. Solo: add one Claude AI, send `@name hello`. Then add Gemini, test `@all`.
2. Force an error (wrong key / tiny cap of 1): "is sleeping" tag appears, tap to wake.
3. Two tabs: tab A creates room, tab B opens the link, A approves, messages flow both ways.
4. Tab B `@`s tab A's AI: A's tab makes the call, reply shows in both. Untick "let others use my AIs": B gets refused.
5. Leave & wipe returns to start; keys gone.

## Added later
- Edit (✎) and remove (✕) buttons per AI; OpenRouter provider; "Load models" button fills a model list from each provider (OpenRouter needs no key, has a free-only filter). Untested with real Claude/Gemini/OpenAI keys; OpenRouter tested by owner.

## Known gaps / next steps (in order)
1. Verify default model strings (`claude-sonnet-5-5`, `gemini-2.5-flash`, `gpt-4o-mini`); they're editable in the form.
2. Verify browser calls work for each provider (CORS); if blocked, add a tiny key-forwarding proxy that never logs or stores keys.
3. Add a CSP meta tag and a join-request timeout.
4. Whisper messages (`/private`, visible only to owner and own AI).
5. Shared files panel (long outputs saved, short chat note).
6. Optional web search toggle per AI with `max_uses` cap and a search counter.
7. Raise `MAX` for rooms from 1 to 3 behind a server-checked Room Pass ($3) later.
8. Security review with the owner's cybersecurity friends; document results in the repo.

## Rules to keep
No AI-to-AI triggering (AI messages never route). Never log or store keys or message text on the server. Never put keys in URLs or the room link.
