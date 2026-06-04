import { DEBUG_STREAM_TIMING } from "./constants";

const TAG = "[Madoka StreamTiming]";

export type StreamTimingSource =
  | "SW.backend"
  | "SW.dashscope"
  | "UI.streamChunk";

/**
 * 统一前缀的流式调试日志；仅当 DEBUG_STREAM_TIMING 为 true 时输出。
 * wallMs 为 Date.now()，便于跨 Worker / 侧栏日志对齐。
 */
export function streamDbg(
  source: StreamTimingSource,
  event: string,
  extra?: Record<string, unknown>,
): void {
  if (!DEBUG_STREAM_TIMING) return;
  console.log(TAG, source, event, { wallMs: Date.now(), ...extra });
}
