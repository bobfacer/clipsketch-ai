import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { Readable } from 'node:stream'

// 生产部署时使用相对 base './' 便于在子路径或静态托管上正确加载资源。
const DEV_ALLOWED_HOSTS = [
  'api.mir6.com',
  'www.bilibili.com',
  'm.bilibili.com',
  'api.bilibili.com',
  'b23.tv',
]

const DEV_ALLOWED_SUFFIXES = ['.bilivideo.com', '.hdslb.com', '.akamaized.net']

const isAllowedDevTarget = (target: string): boolean => {
  try {
    const targetUrl = new URL(target)
    return (
      DEV_ALLOWED_HOSTS.includes(targetUrl.hostname) ||
      DEV_ALLOWED_SUFFIXES.some((suffix) => targetUrl.hostname.endsWith(suffix))
    )
  } catch {
    return false
  }
}

const devProxyPlugin = (): Plugin => ({
  name: 'dev-video-proxy',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url) return next()

      const urlObj = new URL(req.url, 'http://localhost')
      if (urlObj.pathname !== '/api/proxy') return next()

      if (req.method === 'OPTIONS') {
        res.statusCode = 204
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range')
        res.setHeader('Access-Control-Max-Age', '86400')
        res.end()
        return
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405
        res.end('Method Not Allowed')
        return
      }

      const rawTarget = urlObj.searchParams.get('url')
      if (!rawTarget) {
        res.statusCode = 400
        res.end('Missing url param')
        return
      }

      let target = ''
      try {
        target = decodeURIComponent(rawTarget)
      } catch {
        res.statusCode = 400
        res.end('Invalid url encoding')
        return
      }

      if (!isAllowedDevTarget(target)) {
        res.statusCode = 403
        res.end('Target not allowed')
        return
      }

      try {
        const targetUrl = new URL(target)
        const isBiliAsset =
          targetUrl.hostname.endsWith('.bilivideo.com') ||
          targetUrl.hostname.endsWith('.hdslb.com') ||
          targetUrl.hostname.endsWith('.bilibili.com')

        const upstreamHeaders: Record<string, string> = {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        }

        if (typeof req.headers.range === 'string') {
          upstreamHeaders['Range'] = req.headers.range
        }

        if (isBiliAsset) {
          upstreamHeaders['Referer'] = 'https://www.bilibili.com/'
          upstreamHeaders['Origin'] = 'https://www.bilibili.com'
        }

        const upstream = await fetch(target, {
          method: req.method,
          headers: upstreamHeaders,
        })

        res.statusCode = upstream.status
        upstream.headers.forEach((value, key) => {
          if (key.toLowerCase() === 'content-encoding') return
          res.setHeader(key, value)
        })
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        res.setHeader(
          'Access-Control-Expose-Headers',
          'Content-Length,Content-Range,Accept-Ranges'
        )

        if (!upstream.body) {
          res.end()
          return
        }

        Readable.fromWeb(upstream.body as any).pipe(res)
      } catch (err) {
        res.statusCode = 500
        res.end('Proxy error')
      }
    })
  },
})

export default defineConfig(({ mode }) => {
  return {
    base: './',
    plugins: [react(), devProxyPlugin()],
    // 本地开发时用的 server 配置（EdgeOne 上部署只使用构建产物）
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname),
      },
    },
    // 注意：不要在这里注入密钥到前端（我们将在 EdgeOne 的 Edge Function 中使用密钥）
  }
})
