# Keet transcript client example

This dependency-free web app listens for transcript snapshots from Keet and
shows confirmed (`mature`) text separately from replaceable (`immature`) text.

## Run

Serve the main Keet app and this folder from the same origin. Vite serves this
example alongside the main application, so run this from the repository root:

```bash
npm run dev
```

Open:

- Keet: `http://localhost:5173/`
- Client: `http://localhost:5173/client_example/`

`BroadcastChannel` only communicates between pages with the same origin
(protocol, hostname, and port). Different origins require a relay such as a
WebSocket server.

Keep the client tab open and start recording in Keet. Mature text is stable;
the entire immature region is replaced whenever Keet sends a corrected
hypothesis.
