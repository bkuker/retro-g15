<script setup lang="ts">
import RetroG15 from "./RetroG15.vue";
import DiagPanel from "./DiagPanel.vue";
import Editor from "./Editor.vue";
import { pti as sourceToPTI } from "@lib/assembler.ts";

import example from '../assets/fib.asm?raw';
import { ref, watch } from "vue";

let source = ref<string>(example);

const errors = ref<Array<{ line: number, message: string }>>([]);
let currentLine = ref(NaN);

let res = ref();

const pti = ref<string>("")
watch(
  source,
  (newSource) => {
    try {
      res.value = sourceToPTI(newSource);
      errors.value = [];
    } catch (e) {
      console.log(e);
      res.value = {
        pti: "",
        locToLine: new Map(),
        hints: new Map(),
      };
      errors.value = [e] as Array<{ line: number, message: string }>;
    }
  },
  { immediate: true }
)

</script>

<template>
  <div class="layout">
    <RetroG15 class="emulator" :pti="res.pti" @pc="e => currentLine = res.locToLine.get(e.loc)" />
    <div class="editor">
      <Editor v-model="source" :current-line="currentLine" :errors="errors" :hints="res.hints"/>
    </div>
    <div class="diag">
      <DiagPanel />
    </div>
    <div class="resolved">{{ res.resolved }}</div>
    <div class="pti">{{ res.pti }}</div>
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
  grid-template-columns: 584px 1fr 420px 260px;
  grid-template-rows: 1fr 536px;
  grid-template-areas:
    "emulator editor resolved pti"
    "emulator editor diag diag";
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
  zoom: 90%;
}


.pti {
  grid-area: pti;
  white-space: pre;
  font-family: monospace;
  overflow: auto;
  padding-left: 10px;
  border: 1px solid black;
}

.resolved {
  grid-area: resolved;
  white-space: pre;
  font-family: monospace;
  overflow: auto;
  border: 1px solid black;
  padding-left: 10px;
}

.editor {
  grid-area: editor;
  min-width: 0;
  /* lets the column shrink instead of forcing a horizontal scroll */
  overflow: auto;
}

.diag {
  grid-area: diag;
  background-color: #FFD;
    border: 1px solid black;
    zoom: 90%;
}
</style>