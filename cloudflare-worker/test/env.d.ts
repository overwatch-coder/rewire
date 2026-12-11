declare namespace Cloudflare {
  interface Env extends Pick<import('../src/index').Env, keyof import('../src/index').Env> {}
  interface GlobalProps { mainModule: typeof import('../src/index') }
}
