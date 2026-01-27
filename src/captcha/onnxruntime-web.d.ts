/**
 * 简易类型声明，用于未安装 onnxruntime-web 时通过 tsc 检查。
 * 安装依赖后以包内类型为准。
 */
declare module 'onnxruntime-web' {
  export interface WasmFilePaths {
    mjs?: string | URL
    wasm?: string | URL
  }

  export interface Env {
    wasm: {
      wasmPaths?: string | WasmFilePaths
      wasmBinary?: ArrayBuffer | Uint8Array
      numThreads?: number
    }
    logLevel?: 'verbose' | 'info' | 'warning' | 'error' | 'fatal'
  }

  export const env: Env

  export interface OrtTensor {
    data: Float32Array
    dims: number[]
  }

  export interface InferenceSession {
    run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>
  }

  export namespace InferenceSession {
    function create(
      url: string,
      opts?: { executionProviders?: string[] }
    ): Promise<InferenceSession>
  }

  export const Tensor: new (type: string, data: Float32Array, dims: number[]) => OrtTensor
}
