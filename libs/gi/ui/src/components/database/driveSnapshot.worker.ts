import type { DatabaseSnapshotRequest } from '@genshin-optimizer/common/database'
import { processDriveSnapshotRequest } from './driveSnapshotCodec'

self.addEventListener(
  'message',
  ({ data }: MessageEvent<DatabaseSnapshotRequest>) => {
    self.postMessage(processDriveSnapshotRequest(data))
  }
)
