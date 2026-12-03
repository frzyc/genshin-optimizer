import type { Command, Response } from './worker.js'
import { createWorkerHandle } from './worker.js'

declare function postMessage(res: Response): void

// not `setTimeout`, which browsers clamp to about 4 ms when nested
const { port1, port2 } = new MessageChannel()
const { onMsg, step } = createWorkerHandle(
  (r) => postMessage(r),
  () => port2.postMessage(0)
)
port1.onmessage = step
onmessage = ({ data }: MessageEvent<Command>) => onMsg(data)
