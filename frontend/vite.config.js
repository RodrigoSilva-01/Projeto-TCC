
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFile } from 'node:fs/promises'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),

    {
      name: 'site-institucional-inicio',

      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (req.url === '/' || req.url?.startsWith('/?')) {
            try {
              const html = await readFile(
                new URL('./public/Prototipo/index.html', import.meta.url),
                'utf-8'
              )

              res.statusCode = 200
              res.setHeader('Content-Type', 'text/html; charset=utf-8')
              res.end(html)
            } catch (error) {
              next(error)
            }

            return
          }

          next()
        })
      },
    },
  ],
})
