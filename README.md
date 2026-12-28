# VIZIUM CRM de chats

Every chat of a small business in one sales funnel, with an AI that answers in seconds using only that business's own information.

[Versión en español](README.es.md)

![Customer funnel with sample data](docs/panel.webp)

## The problem

Customers write on WhatsApp, Instagram, Messenger or Telegram, nobody answers in time, and the sale is lost. Here each message goes to a single panel: the AI replies, fills in the customer's record and moves them to the next stage. When it doesn't know something, it calls a person.

> A growing project by VIZIUM Software. The business and customers shown are fictional.

## Status

- **Working today:** the panel, the n8n workflow and the AI replies, tested with simulated customers.
- **Yape payments:** tested with sample notices and receipts.
- **Built, not yet tested with real accounts:** the Telegram, WhatsApp, Instagram and Messenger nodes, which wait for each client's credentials, and the move to Supabase.

## How it is built

| Part | Where | What it does |
| --- | --- | --- |
| Web panel | Netlify, `public/` | HTML, CSS and JavaScript with no framework |
| Private API | Netlify Functions, `netlify/functions/` | Login, funnel rules and the entry point for n8n |
| Automation | n8n, `n8n/vizium-crm-chats.json` | One workflow: receive, ask the AI, reply and record |
| Payments (optional) | n8n, `n8n/vizium-pagos-yape.json` | Checks that a Yape payment really arrived. Turned on from the panel: [guide, in Spanish](docs/PAGOS.md) |
| Data | Netlify Blobs for testing; Supabase for a real client | JSON documents with version checks, so two edits never overwrite each other |

## Rules that protect the business

- The AI only uses the information loaded by the business. If something is missing, a person takes over.
- The AI can move a customer forward, but it never marks a sale as closed. Only a person can, or the payments module once the money has arrived.
- Daily limits on AI replies (40 per chat, 300 in total) prevent surprise costs.
- A message delivered twice by the channel is answered once.
- Passwords are stored as `scrypt` hashes, sessions are signed `HttpOnly` cookies, and the repository holds no keys.

## Run it

You need Node 22 or newer.

```bash
npm install
cp .env.example .env     # set the email, password and shared secret
SIMULAR_N8N=1 npm run dev
```

Open http://localhost:8888. With `SIMULAR_N8N=1` a small simulator answers in place of n8n.

`npm test` covers login, permissions, duplicates, AI limits and both data stores. Steps to deliver it to a client are in the [Spanish README](README.es.md#entregarlo-a-un-cliente).
