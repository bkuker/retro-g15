<script setup lang="ts">
import RetroG15 from "./RetroG15.vue";
import DiagPanel from "./DiagPanel.vue";
import Editor from "./Editor.vue";
import { pti as sourceToPTI, resolve as resolveSource } from "@lib/assembler.ts";

import example from '../assets/fib.asm?raw';
import { ref, watch } from "vue";

let source = ref<string>(example);
const pti = ref<string>("")
const errors = ref<Array<{ line: number, message: string }>>([]);



watch(
  source,
  (newSource) => {
    try {
      pti.value = resolveSource(newSource);
      errors.value = [];
    } catch (e) {
      console.log(e);
      pti.value = "";
      errors.value = [e];
    }
  },
  { immediate: true }
)

</script>

<template>
  <div class="layout">
    <RetroG15 class="emulator" :pti="pti" />
    <div class="editor">
      <Editor v-model="source" :errors="errors" />
    </div>
    <div class="diag">
      <DiagPanel />
    </div>
    <div class="pti">{{ pti }}</div>
  </div>
</template>

<style>
body {
  margin: 0;
}
</style>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 648px 740px 1fr;
  grid-template-rows: 1fr 536px;
  grid-template-areas:
    "emulator editor pti"
    "emulator diag pti";
  height: 100dvh;
}

/* Override the host's body-derived margin and 100vh minimum so it fills
   exactly its grid cell instead of overflowing the page. */
.emulator {
  grid-area: emulator;
  margin: 0;
  min-height: 0;
  height: 100%;
  overflow: auto;
}

.pti {
  grid-area: pti;
  white-space: pre;
  font-family: monospace;
}

.editor {
  grid-area: editor;
  min-width: 0;
  /* lets the column shrink instead of forcing a horizontal scroll */
  overflow: auto;
}

.diag {
  grid-area: diag;
}
</style>