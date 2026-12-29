const groups = [
  ['TypeScript', '#218cca', 'ts tsx mts cts'],
  ['JavaScript', '#ffc342', 'js jsx mjs cjs'],
  ['Python', '#3982a3', 'py pyi pyx ipynb'],
  ['Rust', '#c75730', 'rs'],
  ['Go', '#14b7ba', 'go'],
  ['HTML', '#fc6435', 'html htm svelte astro'],
  ['CSS', '#9163cc', 'css scss less sass styl'],
  ['Vue', '#28ae81', 'vue'],
  ['Markdown', '#419d91', 'md mdx rst txt adoc'],
  ['Data', '#ed7744', 'json jsonc toml yml yaml xml csv lock'],
  ['C / C++', '#c25989', 'c h cpp hpp cc cxx hxx m mm'],
  ['Java / Kotlin', '#b14734', 'java kt kts scala'],
  ['Ruby', '#e73d49', 'rb erb'],
  ['Shell', '#67a64c', 'sh bash zsh ps1 bat cmd fish'],
  ['C#', '#8755b8', 'cs csx'],
  ['Swift', '#ff8354', 'swift'],
  ['Dart', '#2681ce', 'dart'],
  ['PHP', '#6b73ab', 'php'],
  ['Shader', '#45aba3', 'glsl wgsl frag vert hlsl'],
  ['Media', '#d45561', 'svg jpg jpeg webp gif png ico avif ttf woff woff2 mp4 mov webm wav mp3 glb'],
  ['Other', '#7088a4', ''],
]
export const languages = groups.map(([name, color]) => ({ name, color }))
const lookup = new Map(groups.flatMap(([, , extensions], i) =>
  extensions.split(' ').map(e => [e, i] as const)))

export function language(path: string) {
  const dot = path.lastIndexOf('.')
  const ext = dot > path.lastIndexOf('/') ? path.slice(dot + 1).toLowerCase() : ''
  return lookup.get(ext) ?? groups.length - 1
}
