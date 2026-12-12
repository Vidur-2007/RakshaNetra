// Vite's `?url` import suffix, used for `@contentauth/c2pa-web`'s wasm resource (image/c2pa.ts).
// This package's tsconfig sets `types: []`, so `vite/client` is not ambient here; declared locally
// instead of widening every consumer's type scope.
declare module '*?url' {
  const src: string;
  export default src;
}
