# chevir-upload

Small Cloud Run service that receives /qeyd/ recordings and /rey/ answers when a contributor presses **Göndər**.
API, storage layout, Firestore records, limits and the Google Cloud deployment: [`docs/UPLOAD.md`](../docs/UPLOAD.md).

```bash
npm ci
npm test                                  # API tests (memory database, local fake bucket)
PORT=8787 npm run dev                     # local service: DB=memory STORE=local BOT_CHECK=off
```

The site uses it only when built with `VITE_UPLOAD_API` (see `.env.example`).
