# AI Room: handoff for the next Claude

## Goal
A room where people bring their own AIs (any provider). Humans route work with `@name`; AIs never talk to each other. Each owner pays via their own API key, which stays in that browser tab's memory and is never sent to the relay. Two modes: **Solo** (1 human, up to 6 AIs, no server needed) and **2-person room** (relay server, 1 AI each for now).

## Live
- Repo: github.com/sikkuumi/AIROOM (public, MIT)
- Deployed: https://airoom-znhz.onrender.com (Render free tier: sleeps after 15 min idle, ~1 min wake-up; memory is wiped on sleep/restart)
- Render settings: Node, build `npm install`, start `node relay.js`, no environment variables. Pushing to `main` redeploys automatically.

## Tested on real devices
- Solo room; 2-person room (create, join, approve, `@name`, OpenRouter models, cross-device AI calls, edit/remove AI, sleeping tag).
- Chrome works. **Brave: Shields can block the room connection; turn Shields off for this site.**

## Changes in this version (relay.js + index.html), relay tested with a scripted test, browser side NOT yet tested on devices
- `@all` now triggers only the sender's own AIs (another person's `@all` no longer calls your AIs).
- Auto-reconnect: each seat gets a secret resume token (kept in tab memory only, never in the URL). If the connection drops, the page retries with backoff and resumes the same seat. The server holds a dropped seat for 2 minutes; the other person sees "lost connection" / "is back". Messages sent while someone is away are not delivered (nothing is stored).
- Keep-alive: the page pings every 25 s; the server pings every 30 s and drops dead sockets.
- Status shows the close code; after 3 failed connects it suggests turning off Brave Shields. Tapping the status, or returning to the tab, retries.
- Leave & wipe tells the server first, so the room ends immediately.
- Host sees "Join request withdrawn" if a joiner leaves before approval; if the guest leaves, the host's link reappears so someone else can join.

## Device test checklist for this version
1. Create on device A, join on device B, chat both ways.
2. On B, switch to another app for ~30 s, come back: B shows "Reconnected", A shows "lost connection" then "is back", chat still works.
3. Same with A (host).
4. B taps Leave & wipe: A sees "left" and the link again.
5. Bro types `@all`: only Bro's AIs answer.

## PLAN CHANGE (latest): solo, local, portfolio project
Owner dropped MCP seats, pairing codes, short room codes, https-first and any business goal (MCP is pull-based, needs a public https address, and local MCP needs a desktop app). New goal: a finished solo room, run on localhost (`python3 -m http.server` or `node relay.js`) or static GitHub Pages, that helps build lowtri/Meshgen (Rust low-poly 3D generator): 2 Claude AIs (coding, reasoning) + Gemini (layouts, images). Claude subscriptions can't be used by login, so Claude seats need API keys or the Manual (paste) provider.
Done in this version: per-AI role/instructions; Manual (paste, no key) provider; Project files panel (upload/paste, tick to send, download); "Save code N as file" on AI replies. Syntax-checked only, not run on a device.
Also done: tap a chip to insert @name; "Team roles" panel (assign/edit all roles in one place, with presets Coder/Reasoner/Designer/Reviewer); every AI is told the team roster (it can't call teammates, only suggest an @).
Next: 1) image attach (reference images to Claude/Gemini), 2) Gemini image generation + SVG/HTML layout preview (check current Gemini docs for model names), 3) GLB viewer with triangle counter (Three.js from cdnjs), 4) save/restore setup on device with passphrase (WebCrypto), 5) README with screenshots + Brave note, CSP, room cap.

## UI redesign (latest, syntax- and id-checked only, not run on a device)
Dark black/purple theme (#792cf0). Chat bubbles: my messages and my AIs on the right, friend and friend's AIs on the left (solo: me right, AIs left). `@all` chip; message bar with attach (text/code files), mic (browser voice typing) and send; ⚙ opens Setup (Add AI, Team roles); round translucent ☰ button opens a Folders & files card. Code blocks in AI replies auto-save (unticked) to a folder named after the AI; files can be added as `folder/name.ext`. Not built: image attach, GLB viewer, runner/terminal, failover, pipelines, encrypted save (see FULL_BUILD_SPEC.md). MCP stays dropped.

## MCP bridge (built, supersedes "MCP dropped" for the hosted relay)
`mcp.js` (no deps) adds a stateless JSON-RPC MCP endpoint at `/mcp` (tools: join_room, get_mentions, post_reply, room_info) and WebSocket messages `mccreate/mcresume/mcmsg/mcseatok/mcseatno`. Page button "Solo room with MCP" creates a room code; MCP apps join by code plus seat token; owner approves; mentions queue per seat; replies are pushed to the page. mcp.js passes a local test with fake sockets. NOT tested: relay.js with the real `ws` package, the page in a browser, or a real Claude connector. Needs a public https address.

## Old plan (dropped, kept for reference)
## Next steps (in order)
1. MCP seats (keyless): relay exposes `/mcp` (Streamable HTTP, official MCP TypeScript SDK) with tools `get_mentions`, `post_reply(mention_id, text)`, `room_info`. An @mention of an MCP AI is queued in memory (10 min TTL, capped, wiped with the room); the owner tells their own Claude/ChatGPT app "check the room". No tool lets an AI post unprompted or @ another AI.
2. Pairing code instead of Google sign-in: owner taps "Add MCP AI", tab shows a 6-digit single-use code (expires in 5 min). The connector's OAuth sign-in page on the relay just asks for that code and links that Claude to the seat. Access tokens live in memory only.
3. Short room codes (e.g. `KX7-42P`) instead of UUID links, with join rate limiting and mandatory host approval.
4. Mark room text as untrusted in MCP tool results (prompt-injection risk); advise connecting in a chat without other powerful connectors.
5. Verify default model strings and browser CORS for Claude, Gemini and OpenAI keys.
6. CSP meta tag, join-request timeout, README (include the Brave note).
7. Later: whispers, shared files panel, per-AI web search toggle, free-provider presets (Groq, Gemini free tier, local), Room Pass for 3 AIs each, security review with the owner's friends.

## Decided
No AI-to-AI talk. No Claude subscription sign-in (Anthropic disallows subscription tokens in third-party tools); MCP seats are the keyless path instead. No private P2P room for now. Everything must stay free to run.

## Rules to keep
No AI-to-AI triggering (AI messages never route). Never log or store keys or message text on the server (the MCP mention queue is the one in-memory, short-TTL exception). Never put keys or resume tokens in URLs or the room link.
