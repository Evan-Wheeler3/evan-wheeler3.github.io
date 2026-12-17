// Classic worker fallback for browsers that cannot stream-compile the engine.
// Stockfish reads its WASM URL from the first field of the worker hash.
WebAssembly.instantiateStreaming = async (source, imports) => {
  const response = await source;
  return WebAssembly.instantiate(await response.arrayBuffer(), imports);
};
importScripts('./engine/stockfish-19-lite-single.js?retry=11');
