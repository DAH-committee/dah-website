import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { seoPlugin } from './scripts/vite-seo-plugin.mjs'

// 37_OG: index.html의 %SITE_URL% 치환.
// 카카오톡 등 공유 크롤러는 JS를 실행하지 않으므로 og:image·og:url이 정적 HTML에
// https 절대 URL로 박혀 있어야 한다(상대경로는 카카오가 무시). 도메인은 하드코딩하지 않고
// VITE_SITE_URL 환경변수로만 주입한다(Vercel > Settings > Environment Variables).
// 미설정 시에는 빈 문자열로 치환해 상대경로로 남긴다 — 깨진 '%SITE_URL%' 문자열이
// 산출물에 남지 않게 하고, 대신 빌드 로그에 경고를 남긴다.
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteUrl = (env.VITE_SITE_URL || '').trim().replace(/\/+$/, '')
  let ogOutFile = ''

  if (!siteUrl) {
    console.warn(
      '[dah] VITE_SITE_URL 미설정 — og:image·og:url이 상대경로로 남습니다. ' +
        '카카오톡 공유 미리보기가 이미지를 읽지 못하니 배포 환경에 설정하세요(예: https://example.vercel.app).'
    )
  }

  return {
    plugins: [
      react(),
      seoPlugin({ siteUrl }),
      {
        name: 'dah-html-site-url',
        transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl),
      },
      {
        // 공유 미리보기 카드 두 판. 소스 index.html 은 사진 없는 글자 카드(문서, 시트, 워크스페이스, 접수 같은 화면용)이다.
        // 빌드가 끝난 뒤 글자 카드 판은 index-plain.html 로 두고, index.html 은 큰 사진 카드 판으로 바꾼다.
        // Vercel 은 index.html 파일이 있으면 홈(/)을 규칙 없이 그 파일로 내주므로 홈이 큰 카드가 되고,
        // 나머지 주소는 vercel.json 의 마지막 규칙이 index-plain.html 로 보낸다(공개 페이지는 서버가 큰 카드로 만든다).
        name: 'dah-og-variants',
        apply: 'build',
        configResolved(config) {
          ogOutFile = resolve(config.root, config.build.outDir, 'index.html')
        },
        closeBundle: {
          order: 'post',
          handler() {
            if (!ogOutFile || !existsSync(ogOutFile)) return
            const hero = `${siteUrl}/videos/hero-poster.jpg`
            const photo = [
              `<meta property="og:image" content="${hero}" />`,
              `<meta property="og:image:secure_url" content="${hero}" />`,
              '<meta property="og:image:type" content="image/jpeg" />',
              '<meta property="og:image:width" content="1920" />',
              '<meta property="og:image:height" content="1080" />',
              `<meta name="twitter:image" content="${hero}" />`,
            ].join('\n  ')
            const plain = readFileSync(ogOutFile, 'utf8')
            const wide = plain.replace(/<meta name="twitter:card" content="[^"]*" \/>/, `<meta name="twitter:card" content="summary_large_image" />\n  ${photo}`)
            writeFileSync(resolve(dirname(ogOutFile), 'index-plain.html'), plain)
            writeFileSync(ogOutFile, wide)
          },
        },
      },
    ],
  }
})
