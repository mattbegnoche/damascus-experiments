// tsc can't read .astro files (editors use Astro's TS plugin); the container tests only need the factory type.
declare module '*.astro' {
  const component: import('astro/runtime/server/index.js').AstroComponentFactory;
  export default component;
}
