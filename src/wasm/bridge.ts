export interface EngineInfo {
  name: string;
  version: string;
  tileSize: number;
  assetCount: number;
}

interface EunioaWasmExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  alloc(len: number): number;
  dealloc(ptr: number, len: number): void;
  engine_info_ptr(): number;
  engine_info_len(): number;
  manifest_ptr(): number;
  manifest_len(): number;
}

export interface EunioaWasmBridge {
  engineInfo: EngineInfo;
  rawManifestJson: string;
}

const decoder = new TextDecoder();

function readUtf8(memory: WebAssembly.Memory, ptr: number, len: number): string {
  const bytes = new Uint8Array(memory.buffer, ptr, len);
  return decoder.decode(bytes);
}

export async function loadWasmBridge(url = "/wasm/eunioa_wasm.wasm"): Promise<EunioaWasmBridge> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch WASM module (${response.status})`);
  }

  let instance: WebAssembly.Instance;
  if ("instantiateStreaming" in WebAssembly && response.headers.get("content-type")?.includes("wasm")) {
    const result = await WebAssembly.instantiateStreaming(response);
    instance = result.instance;
  } else {
    const bytes = await response.arrayBuffer();
    const result = await WebAssembly.instantiate(bytes);
    instance = result.instance;
  }

  const exports = instance.exports as EunioaWasmExports;
  const infoRaw = readUtf8(exports.memory, exports.engine_info_ptr(), exports.engine_info_len());
  const rawManifestJson = readUtf8(exports.memory, exports.manifest_ptr(), exports.manifest_len());

  return {
    engineInfo: JSON.parse(infoRaw) as EngineInfo,
    rawManifestJson
  };
}
