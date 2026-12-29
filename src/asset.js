// A single code path for a normal website and the optional portable build.
export function asset(path) {
  return globalThis.quinnFiles?.[path] ?? path
}
