<script setup lang="ts">
import RetroG15 from "./RetroG15.vue";
import DiagPanel from "./DiagPanel.vue";
</script>

<template>
  <div class="layout">
    <RetroG15 class="emulator" />
    <div class="editor">
      <DiagPanel/>
    </div>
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
  grid-template-columns: 648px 1fr;
  height: 100dvh;
}

/* Override the host's body-derived margin and 100vh minimum so it fills
   exactly its grid cell instead of overflowing the page. */
.emulator {
  margin: 0;
  min-height: 0;
  height: 100%;
  overflow: auto;
}

.editor {
  min-width: 0;   /* lets the column shrink instead of forcing a horizontal scroll */
  overflow: auto;
}
</style>