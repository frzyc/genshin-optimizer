// viteStaticCopy contains some `require`, so we need to have our config as .mts instead of .ts.
// https://vitejs.dev/guide/troubleshooting.html#this-package-is-esm-only

import { resolve } from 'node:path'
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin'
/// <reference types='vitest' />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, normalizePath } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import pkg from './package.json' with { type: 'json' }

export default defineConfig(({ mode }) => ({
  base: '',
  root: __dirname,
  cacheDir: '../../node_modules/.vite/apps/zzz-frontend',

  server: {
    port: 4200,
    host: 'localhost',
    // Vite automatically blocks files being served outside of the 'project root'
    // Because of the added project.json for version tracking in apps/zzz-frontend,
    // the project root is changed to apps/zzz-frontend incorrectly.
    // This sets it back to the correct workspace root
    fs: {
      allow: ['../..'],
    },
  },

  preview: {
    port: 4300,
    host: 'localhost',
  },

  plugins: [
    react(),
    nxViteTsPaths(),
    // Nx executor for vite does not support `assets` prop for copying files.
    // So we need to do it with this plugin. This works for both `build` and `serve`.
    viteStaticCopy({
      targets: [
        {
          src: normalizePath(
            resolve('../../libs/common/localization/assets/locales')
          ),
          dest: 'assets',
        },
        {
          src: normalizePath(
            resolve('../../libs/zzz/localization/assets/locales')
          ),
          dest: 'assets',
        },
        {
          src: normalizePath(
            resolve('../../libs/zzz/dm-localization/assets/locales')
          ),
          dest: 'assets',
        },
        {
          src: normalizePath(resolve('../../apps/zzz-frontend/assets/*')),
          dest: 'assets',
        },
      ],
      // Force page to reload if we change any of the above files
      watch: {
        reloadPageOnChange: true,
      },
    }),
  ],

  define: {
    'process.env': process.env,
    __VERSION__: `"${pkg.version}"`,
    __GOOGLE_DRIVE_CLIENT_ID__: JSON.stringify(
      loadEnv(mode, __dirname)['VITE_GOOGLE_DRIVE_CLIENT_ID'] ?? ''
    ),
  },

  // Uncomment this if you are using workers.
  worker: {
    // https://vitejs.dev/guide/migration#worker-plugins-is-now-a-function
    plugins: () => [nxViteTsPaths()],
  },

  build: {
    sourcemap: true,
    outDir: '../../dist/apps/zzz-frontend',
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },

  test: {
    watch: false,
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../coverage/apps/zzz-frontend',
      provider: 'v8',
    },
  },
}))
