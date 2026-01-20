# Vercel Deployment Guide

This project uses a `/api/proxy` endpoint to fetch Bilibili assets with the proper headers for frame capture. On Vercel, the proxy is provided by `api/proxy.ts` (Edge runtime).

## Prerequisites

- A Vercel account
- This repo pushed to GitHub/GitLab/Bitbucket

## Deploy Steps

1. Create a new project in Vercel and import this repository.
2. Framework: Vite (Vercel usually detects this automatically).
3. Build settings:
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Environment variables (Project Settings → Environment Variables):
   - `VITE_VIDEO_PROXY_BASE` = `/api/proxy?url=` (optional; this is already the default)
   - If you use AI features:
     - `GEMINI_API_KEY`
     - `GEMINI_API_URL`
5. Deploy.

## Verify Proxy Works

After deployment, open:

```
https://<your-vercel-domain>/api/proxy?url=https%3A%2F%2Fapi.bilibili.com%2Fx%2Fweb-interface%2Fview%3Fbvid%3D<YOUR_BVID>
```

You should get a JSON response from Bilibili (status `200` and `code: 0`).

To validate video capture, open DevTools → Network and check that requests to `/api/proxy?url=...` return:

- `Content-Type: video/mp4`
- `Status: 206 Partial Content` (often seen when `Range` is used)

## Custom Domain

In Vercel → Settings → Domains, add your custom domain and follow the DNS instructions.

## Notes

- Bilibili direct URLs expire. If frame capture fails after some time, re-import the original Bilibili URL to refresh the link.
- Vercel does not provide a fixed public IP. If you need a fixed IP, use a VPS and serve the app yourself.
