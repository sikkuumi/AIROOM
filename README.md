# AI Room

A chat room where **your own AIs share one conversation and one set of project files**. Add Claude, Gemini, OpenRouter models or any OpenAI-compatible API, give each a name and a role, and call them with `@name`. Run it alone (solo room) or with a friend (2-person room). Your API keys stay in your browser tab.

> **Status:** experimental side project. It works end to end in the author's tests, but it has not had a formal security audit. See [Limitations](#limitations).

## Why

Using several AIs together usually means copying context between separate chats. AI Room puts them in one room: every AI sees the same conversation and the files you choose, so each can build on the others' work. You stay in control of who answers and when.

## Features

- **`@name` and `@all`:** call one AI, or all of your own AIs at once. AIs never trigger each other, so there are no runaway loops or surprise bills.
- **Bring your own key:** requests go from your browser straight to the AI provider. There is no AI Room server in between for solo use.
- **Mixed providers:** Claude, Gemini, OpenAI-style APIs, OpenRouter (with a model list and a free-only filter), and a **Manual (paste)** provider.
- **Roles:** give each AI instructions (for example "Rust coder" or "reviewer"), with presets. Every AI is told who else is on the team.
- **Project files and folders:** upload or paste files, tick the ones to send, and download them again. Code blocks in AI replies are saved automatically into a folder per AI.
- **Per-AI call limits** and a "name is sleeping" tag when a provider rate-limits you or credit runs out.
- **2-person rooms:** a small relay passes chat messages between two people, with host approval, auto-reconnect, and each person's AIs shown on their own side.
- **Clean dark interface** with code blocks, copy buttons and voice typing (your browser's built-in dictation).

## Try it online

A hosted demo is at **https://airoom-znhz.onrender.com**. It runs the same app, so it is the quickest way to try it, and it also supports 2-person rooms.

- It runs on a free host that sleeps when idle, so the first load can take about a minute.
- On a hosted site, the page code is delivered by the server each time. Use a dedicated key with a spending limit, or run your own copy (below) if you want full control.

## Quick start (solo room)

You need a browser and any way to serve a folder.

```bash
git clone https://github.com/sikkuumi/AIROOM.git
cd AIROOM
python3 -m http.server 8080
```

Running locally is optional. It starts instantly, needs no hosting, and keeps the page code on your own device. Open `http://localhost:8080`, enter a name, and choose **Start solo room**. Open **Setup**, add an AI (provider, model, API key), then message it:

```
@coder write a function that parses this spec
@all summarize the plan in one paragraph
```

No API key? Add an AI with the **Manual (paste, no key)** provider. The room shows you the full prompt to copy into any AI app, and you paste the reply back.

## 2-person room

The relay is a small Node server. It passes chat messages between two people. It never sees API keys.

```bash
npm install
npm start          # or: PORT=8081 node relay.js
```

Open the address in two browsers, choose **Create 2-person room** in one, and send the room link to your friend. The host approves the join request. Each person adds their own AIs; either person can `@` any AI in the room (an owner can turn this off), and `@all` only calls the sender's own AIs.

## MCP room (experimental)

Choose **Solo room with MCP** to let an MCP-capable AI app (for example a Claude custom connector) join your room by code. It needs the relay, so it works on the hosted demo or `npm start`, not on a plain static page.

1. The room shows a code like `K7F2-93QX`.
2. In your AI app, add a custom connector pointing at `https://YOUR-HOST/mcp`.
3. Tell the AI: "Join AI Room with code K7F2-93QX as coder." Approve its request in the room.
4. Message it with `@coder ...`, then tell the AI to check the room. It reads the request, the recent chat and your ticked files, and posts its reply into the room.

It is pull-based: the AI only acts when you tell it to check. Room content is handed to the AI marked as untrusted. Rooms live in server memory and expire.

## Providers

| Provider | What you need | Notes |
| --- | --- | --- |
| Claude | Anthropic API key | Subscription logins cannot be used by third-party apps; use an API key or Manual paste. |
| Gemini | Google AI API key | Pick a model with **Load models**. |
| OpenAI-style | Key and endpoint URL | Works with any compatible endpoint. |
| OpenRouter | OpenRouter key | **Load models** lists models; "Free only" filters to free ones. Some models cannot chat. |
| Manual | Nothing | Copy the prompt into your own AI app, paste the reply back. |

Model names change often. Use **Load models** or type the name yourself.

## Keeping your keys safe

- Keys live only in the page's memory. Closing or reloading the tab erases them. Nothing is stored on a server, in the URL, or in the room link.
- The relay only forwards chat messages and is not given your keys.
- Because requests are made from your browser, use a **dedicated key with a spending limit**, and do not use the app on a shared or untrusted device.
- Messages are rendered as plain text, so pasted HTML or scripts do not run.

## Hosting

- **Solo room:** it is a single static file, so GitHub Pages works (Settings, Pages, deploy from the `main` branch). The 2-person room will not work there because it needs the relay.
- **2-person room:** run `relay.js` on any Node host. Free hosts such as Render work (Build: `npm install`, Start: `npm start`). Free tiers may sleep when idle, so rooms live in memory and are lost when the server restarts.

## Project layout

```
index.html     The whole app (HTML, CSS, JavaScript in one file)
relay.js       Small WebSocket relay for 2-person rooms; also serves index.html
mcp.js         Optional MCP bridge (used by relay.js, no dependencies)
package.json   Node dependency (ws) and start script
```

## Limitations

- Claude, Gemini and OpenAI calls are written from the providers' documentation and have had less testing than OpenRouter.
- No content security policy yet, and no independent security review.
- Rooms are in memory only. A server restart or sleep ends them.
- Some browsers block the relay connection (Brave Shields: turn them off for the site).
- Phones and tablets pause background tabs; the page reconnects automatically when you return.
- Image attachments, a 3D model viewer, backup-AI failover and pipelines are not built yet.

## Roadmap

Image attach, GLB model viewer with triangle count, a local command runner panel, backup AI when one hits a limit, `@a > @b` pipelines, encrypted save of your setup on the device.

## Contributing

Issues and pull requests are welcome. Please do not include API keys in issues or screenshots.

## License

MIT
