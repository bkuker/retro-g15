<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'

// Same static location as RetroG15.vue: public/g15/{emulator,webUI}/
const BASE = new URL(`${import.meta.env.BASE_URL}g15/webUI/`, location.href)
const SCOPE = '.g15-diag'

const host = ref<HTMLElement>()
const styles: HTMLStyleElement[] = []
let g15: any = null                    // G15.js module (shared with RetroG15.vue)
let DiagPanelClass: any = null         // DiagPanel class from DiagPanel.js
let panel: { shutDown(): void } | null = null
let disposed = false

let resetHtml : string;

// Same idea as in RetroG15.vue: Common.css / DiagPanel.css style BODY, DIV.x, etc.
// directly, so retarget those at this component and make url()s absolute.
function scopeCss(css: string, cssUrl: URL): string {
  return css
    .replace(/^HTML\s*\{[^}]*\}/gm, '')
    .replace(/^BODY\b/gm, SCOPE)
    .replace(/^([A-Z][A-Z0-9]*)(?=[\s[.:{,])/gm, `${SCOPE} $1`)
    .replace(/url\(\s*(["']?)(?![a-z]+:|\/|#)([^"')]+)\1\s*\)/gi,
      (_m, q: string, p: string) => `url(${q}${new URL(p, cssUrl).href}${q})`)
}

// The panel can only exist while the emulator is running: it reads the processor
// and drum directly. G15.js announces start and stop on document.
function attach() {
    console.log("Attach");
  const ctx = g15?.getG15Context()
  if (panel || disposed || !host.value || !ctx?.processor || !ctx.devices) { return }
  host.value!.innerHTML = resetHtml;
  panel = new DiagPanelClass(ctx, host.value)
}

function detach() {
  console.log("Detach");
  const p = panel
  panel = null
  p?.shutDown()
}

onMounted(async () => {
  const html = await (await fetch(new URL('DiagPanel.html', BASE))).text()
  if (disposed) { return }
  const doc = new DOMParser().parseFromString(html, 'text/html')

  for (const link of doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
    const url = new URL(link.getAttribute('href')!, BASE)
    const css = await (await fetch(url)).text()
    if (disposed) { return }
    const el = document.createElement('style')
    el.textContent = scopeCss(css, url)
    document.head.appendChild(el)
    styles.push(el)
  }
  resetHtml = doc.body.innerHTML;
  //host.value!.innerHTML = resetHtml;

  const [g, d] = await Promise.all([
    import(/* @vite-ignore */ new URL('G15.js', BASE).href),
    import(/* @vite-ignore */ new URL('DiagPanel.js', BASE).href),
  ])
  if (disposed) { return }
  g15 = g
  DiagPanelClass = d.DiagPanel

  document.addEventListener('g15-started', attach)
  document.addEventListener('g15-stopping', detach)
  attach()                             // emulator may already be running
})

onBeforeUnmount(() => {
  disposed = true
  document.removeEventListener('g15-started', attach)
  document.removeEventListener('g15-stopping', detach)
  detach()                             // while our DOM still exists
  styles.splice(0).forEach(s => s.remove())
})
</script>

<template>
  <div ref="host" class="g15-diag" />
</template>

<style scoped>
/* DiagPanel.css lays everything out with position:absolute for a 740x536 pop-up
   window, so give it a positioned box of that size. Override from the parent with
   a class (e.g. <DiagPanel class="diag" />) to change it. */
.g15-diag {
  position: relative;
  box-sizing: border-box;
  width: 740px;
  height: 536px;
  margin: 0;
}
</style>
