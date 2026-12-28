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
  hints?: Map<number, string>;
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
  ".cm-line[data-hint]::after": {
    content: "attr(data-hint)",
    marginLeft: "var(--hint-gap)",
    opacity: "0.5",
    pointerEvents: "none",
  },
});

const mark = Decoration.line({ class: "cm-current-instr" });

// Rebuilt whenever currentLine or hints change
const extensions = computed(() => {
  const n = props.currentLine;
  // Copy here so Vue also tracks changes made inside the Map
  const hints = [...(props.hints ?? [])];

  return [
    theme,
    EditorView.decorations.of((view) => {
      const { doc } = view.state;
      const ranges = [];

      if (n && n >= 1 && n <= doc.lines) {
        ranges.push(mark.range(doc.line(n).from));
      }

      for (const [num, text] of hints) {
        if (num >= 1 && num <= doc.lines) {
          const line = doc.line(num);
          const gap = Math.max(2, 50 - line.length);
          ranges.push(Decoration.line({
            attributes: { "data-hint": text, style: `--hint-gap: ${gap}ch` },
          }).range(line.from));
        }
      }

      return Decoration.set(ranges, true); // true = sort by position
    }),
  ];
});

// Scroll the current line into view when it changes
let view = null as EditorView | null;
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
    @update:model-value="emit('update:modelValue', $event?.toString() ?? '')" @ready="view = $event.view" />
</template>

<style scoped>
.editor {
  height: 100%;
}
</style>