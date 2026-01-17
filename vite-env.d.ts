interface ImportMetaEnv {
  readonly VITE_API_KEY?: string;
  readonly MODE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
