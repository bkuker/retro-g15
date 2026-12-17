<!-- SourceEditor.vue -->
<script setup lang="ts">
import { computed, watch } from "vue";
import CodeMirror from "vue-codemirror6";
import { setDiagnostics, type Diagnostic } from "@codemirror/lint";
import { EditorView, Decoration } from "@codemirror/view";
import { g15 } from "./g15-lang";

const props = defineProps<{
  modelValue: string;
  /** Current instruction, 1-based line number */
  currentLine?: number | null;
  errors?: Array<{ line: number, message: string }>;
}>();

watch(() => props.errors, (es) => {
  view?.dispatch(setDiagnostics(view.state, es?.map(e => {
    const line = view.state.doc.line(e.line);
    return {
      from: line.from,
      to: line.to,
      message: e.message,
      severity: "error"
    }
  }) || []));
});

const emit = defineEmits<{ (e: "update:modelValue", value: string): void }>();

const theme = EditorView.theme({
  "&": { height: "100%" },
  ".cm-scroller": { overflow: "auto" },
  ".cm-current-instr": { backgroundColor: "rgba(255, 200, 0, 0.3)" },
});

const mark = Decoration.line({ class: "cm-current-instr" });

// Rebuilt whenever currentLine changes
const extensions = computed(() => {
  const n = props.currentLine;
  return [
    theme,
    EditorView.decorations.of((view) =>
      n && n >= 1 && n <= view.state.doc.lines
        ? Decoration.set([mark.range(view.state.doc.line(n).from)])
        : Decoration.none
    ),
  ];
});

// Scroll the current line into view when it changes
let view: EditorView | null = null;
watch(
  () => props.currentLine,
  (n) => {
    if (view && n && n >= 1 && n <= view.state.doc.lines) {
      view.dispatch({
        effects: EditorView.scrollIntoView(view.state.doc.line(n).from, { y: "center" }),
      });
    }
  },
  { flush: "post" }
);
</script>

<template>
  <CodeMirror class="editor" basic :lang="g15" :extensions="extensions" :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)" @ready="view = $event.view" />
</template>

<style scoped>
.editor {
  height: 100%;
}
</style>