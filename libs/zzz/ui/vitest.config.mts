import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: __dirname,
  plugins: [nxViteTsPaths()],
  test: {
    environment: 'jsdom',
    include: [
      'src/Settings/driveSnapshot.test.ts',
      'src/Settings/DriveBackup.test.tsx',
    ],
  },
})
