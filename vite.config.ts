import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Cloudflare Web Analytics (cookie-less). The beacon is added only to production builds and only when
 * CF_ANALYTICS_TOKEN is set (the deploy workflow reads it from a repository variable), so local
 * development and forks never send data.
 * "spa": false matters: the app rewrites the URL hash on every edit, which must not count as page views.
 */
function cloudflareAnalytics(token: string | undefined): Plugin {
  return {
    name: 'cloudflare-analytics',
    apply: 'build',
    transformIndexHtml: () =>
      token
        ? [
            {
              tag: 'script',
              injectTo: 'body',
              attrs: {
                defer: true,
                src: 'https://static.cloudflareinsights.com/beacon.min.js',
                'data-cf-beacon': JSON.stringify({ token, spa: false }),
              },
            },
          ]
        : [],
  }
}

/**
 * Google Search Console ownership check ("HTML tag" method). Pass only the content value: the meta tag is
 * added to production builds when GOOGLE_SITE_VERIFICATION is set (a repository variable in the deploy workflow).
 */
function googleSiteVerification(code: string | undefined): Plugin {
  return {
    name: 'google-site-verification',
    apply: 'build',
    transformIndexHtml: () =>
      code ? [{ tag: 'meta', injectTo: 'head', attrs: { name: 'google-site-verification', content: code } }] : [],
  }
}

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the site from /<repo-name>/: the deploy workflow sets BASE_PATH.
  // Locally (and on hosts that serve from the root) it stays '/'.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    cloudflareAnalytics(process.env.CF_ANALYTICS_TOKEN),
    googleSiteVerification(process.env.GOOGLE_SITE_VERIFICATION),
  ],
})
