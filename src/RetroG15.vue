<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, defineProps, watch } from 'vue'

// Emulator files live in public/g15/{emulator,webUI}/ (siblings, as in the repo)
const BASE = new URL(`${import.meta.env.BASE_URL}g15/webUI/`, location.href)

const host = ref<HTMLElement>()
const styles: HTMLStyleElement[] = []
let mod;
let holder: HTMLElement | null = null
let shutDown: (() => void) | null = null
let disposed = false

const props = defineProps<{
  pti: string;
}>();

watch(
  () => props.pti,
  (newPti) => {
    shutDown();
    console.log("ok");
    mod.setPti(newPti);
    shutDown = mod.mountG15();
  }
)

// Common.css / G15.css style HTML, BODY, BUTTON, etc. directly, which would restyle
// the whole app. Retarget those selectors at the host and make url()s absolute.
function scopeCss(css: string, cssUrl: URL): string {
  return css
    .replace(/^HTML\s*\{[^}]*\}/gm, '')
    .replace(/^BODY\b/gm, '.g15-host')
    .replace(/^([A-Z][A-Z0-9]*)(?=[\s[.:{,])/gm, '.g15-host $1')
    .replace(/url\(\s*(["']?)(?![a-z]+:|\/|#)([^"')]+)\1\s*\)/gi,
      (_m, q: string, p: string) => `url(${q}${new URL(p, cssUrl).href}${q})`)
}

function cleanup() {
  holder?.remove()
  holder = null
  styles.splice(0).forEach(s => s.remove())
}

onMounted(async () => {
  // G15.html itself stays untouched; we read it as the source of truth
  const html = await (await fetch(new URL('G15.html', BASE))).text()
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

  // Markup has relative src's (img, audio, iframe); fix them before injecting
  // so the browser never requests them against the app's URL.
  doc.body.querySelectorAll('[src]').forEach(e => {
    e.setAttribute('src', new URL(e.getAttribute('src')!, BASE).href)
  })
  host.value!.innerHTML = doc.body.innerHTML

  // Plain dynamic import straight from public/ (Vite must not process it)
  mod = await import(/* @vite-ignore */ new URL('G15.js', BASE).href)
  if (disposed) { return }
  mod.setPti(props.pti);
  shutDown = mod.mountG15(props.pti)
})

onBeforeUnmount(() => {
  disposed = true
  if (!shutDown || !host.value) {
    cleanup()
    return
  }
  // The emulator's shutdown is asynchronous (stops the processor, then a ~2s
  // power-down timer) and looks elements up by id, so keep its DOM alive in a
  // hidden holder after Vue removes the component.
  holder = document.createElement('div')
  holder.className = 'g15-host'
  holder.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'
  holder.append(...host.value.childNodes)
  document.body.appendChild(holder)
  shutDown()
  setTimeout(cleanup, 100)
})


</script>

<template>
  <div ref="host" class="g15-host" />
</template>

<style>
/* The emulator UI is entirely position:absolute, so the host has no intrinsic
   height. The original page gets one from <body>; give the host one here.
   (Tune or drop this if the parent already has a definite height.) */
.g15-host {
  box-sizing: border-box;
  min-height: 100vh;
}
</style>