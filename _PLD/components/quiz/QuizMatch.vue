<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import QuizFeedback from "~/components/quiz/QuizFeedback.vue";
import { useQuizMatch } from "~/composables/useQuizMatch";
import type { ImageContent, MatchPair, MatchQuestion } from "~/types/quiz";

const props = defineProps<{
  modelValue: { connections: { from: number; to: number }[] } | null;
  question: MatchQuestion;
  isSubmitted: boolean;
  shuffledItems?: { left: MatchPair[]; right: MatchPair[] };
  showCorrect: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [
    value: { connections: { from: number; to: number }[]; isCorrect?: boolean },
  ];
}>();

const {
  leftItems,
  rightItems,
  connections,
  selectedItem,
  initializeItems,
  restoreConnections,
  setItems,
  checkAllPairs,
} = useQuizMatch(props.question.pairs);

const containerRef = ref<HTMLDivElement | null>(null);
const mouseX = ref(0);
const mouseY = ref(0);
const isHoveringOppositeSide = ref(false);
const selectedConnection = ref<{ from: number; to: number } | null>(null);
const hoveredConnection = ref<{ from: number; to: number } | null>(null);
const highlightedCorrectConnection = ref<{ from: number; to: number } | null>(
  null
);

// Color constants for SVG (can't use CSS vars directly in SVG stroke)
const COLORS = {
  primary: "#6366f1", // primary color
  muted: "#6b7280", // muted gray
  success: "#10b981", // emerald-500
  destructive: "#ef4444", // rose-500
  warning: "#f59e0b", // amber-500
};

// Image content helpers
function isImageContent(
  content: string | ImageContent
): content is ImageContent {
  return (
    typeof content !== "string" && ("src" in content || "figure" in content)
  );
}

function getDisplayContent(content: string | ImageContent): {
  text?: string;
  src?: string;
  figure?: string;
} {
  if (typeof content === "string") return { text: content };
  return {
    src: "src" in content ? content.src : undefined,
    figure: "figure" in content ? content.figure : undefined,
  };
}

// Connection state helpers
function getConnectionForItem(item: MatchPair, side: "left" | "right") {
  return connections.value.find((conn) =>
    side === "left" ? conn.from === item.id : conn.to === item.id
  );
}

function isItemConnected(item: MatchPair, side: "left" | "right"): boolean {
  return !!getConnectionForItem(item, side);
}

function isItemSelected(item: MatchPair, side: "left" | "right"): boolean {
  return (
    selectedItem.value?.id === item.id && selectedItem.value?.side === side
  );
}

function isItemInSelectedConnection(
  item: MatchPair,
  side: "left" | "right"
): boolean {
  if (!selectedConnection.value) return false;
  return side === "left"
    ? selectedConnection.value.from === item.id
    : selectedConnection.value.to === item.id;
}

function isItemInHoveredConnection(
  item: MatchPair,
  side: "left" | "right"
): boolean {
  if (!hoveredConnection.value) return false;
  return side === "left"
    ? hoveredConnection.value.from === item.id
    : hoveredConnection.value.to === item.id;
}

function isItemHighlightedCorrect(
  item: MatchPair,
  side: "left" | "right"
): boolean {
  if (!highlightedCorrectConnection.value) return false;
  return side === "left"
    ? highlightedCorrectConnection.value.from === item.id
    : highlightedCorrectConnection.value.to === item.id;
}

function isConnectionCorrect(conn: { from: number; to: number }): boolean {
  const leftItem = leftItems.value.find((i) => i.id === conn.from);
  const rightItem = rightItems.value.find((i) => i.id === conn.to);
  if (!leftItem || !rightItem) return false;
  return leftItem.match === rightItem.match;
}

// Item classes based on state - using shadcn colors
function getItemClasses(item: MatchPair, side: "left" | "right") {
  const isSelected = isItemSelected(item, side);
  const isConnected = isItemConnected(item, side);
  const isInSelectedConn = isItemInSelectedConnection(item, side);
  const isInHoveredConn = isItemInHoveredConnection(item, side);
  const isHighlighted = isItemHighlightedCorrect(item, side);
  const connection = getConnectionForItem(item, side);
  const isCorrect =
    props.isSubmitted && connection && isConnectionCorrect(connection);

  // Active/highlighted state (selection or hover)
  if (isSelected || isInSelectedConn || isInHoveredConn || isHighlighted) {
    return "bg-primary/10 ring-2 ring-primary shadow-md";
  }

  // Connected state
  if (isConnected) {
    if (props.isSubmitted) {
      return isCorrect
        ? "bg-emerald-50 dark:bg-emerald-950/30 ring-2 ring-emerald-500"
        : "bg-destructive/10 ring-2 ring-destructive";
    }
    return "bg-accent ring-2 ring-muted-foreground/50";
  }

  // Default state
  return "bg-card ring-1 ring-border hover:ring-muted-foreground/30 hover:shadow-sm";
}

// Connection dot classes - using shadcn colors
function getDotClasses(item: MatchPair, side: "left" | "right") {
  const isSelected = isItemSelected(item, side);
  const isConnected = isItemConnected(item, side);
  const isInSelectedConn = isItemInSelectedConnection(item, side);
  const connection = getConnectionForItem(item, side);
  const isCorrect =
    props.isSubmitted && connection && isConnectionCorrect(connection);

  if (isSelected || isInSelectedConn) {
    return "bg-primary ring-2 ring-primary/40 scale-125";
  }

  if (isConnected) {
    if (props.isSubmitted) {
      return isCorrect
        ? "bg-emerald-500 ring-2 ring-emerald-300"
        : "bg-destructive ring-2 ring-destructive/40";
    }
    return "bg-muted-foreground ring-2 ring-muted-foreground/30";
  }

  return "bg-border group-hover:bg-muted-foreground/50";
}

// Mouse tracking for drawing connection line
function handleMouseMove(e: MouseEvent) {
  if (!containerRef.value || !selectedItem.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  mouseX.value = e.clientX - rect.left;
  mouseY.value = e.clientY - rect.top;

  const containerWidth = containerRef.value.clientWidth;
  isHoveringOppositeSide.value =
    selectedItem.value.side === "left"
      ? mouseX.value > containerWidth / 2
      : mouseX.value < containerWidth / 2;
}

onMounted(() => {
  containerRef.value?.addEventListener("mousemove", handleMouseMove);
  if (props.shuffledItems) {
    setItems(props.shuffledItems.left, props.shuffledItems.right);
  } else {
    initializeItems();
  }
  restoreState();
});

onUnmounted(() => {
  containerRef.value?.removeEventListener("mousemove", handleMouseMove);
});

watch(
  () => props.shuffledItems,
  (newValue) => {
    if (newValue) setItems(newValue.left, newValue.right);
  },
  { immediate: true }
);

function restoreState() {
  if (props.modelValue?.connections) {
    restoreConnections(props.modelValue.connections);
    if (props.isSubmitted) {
      const result = checkAllPairs();
      emit("update:modelValue", {
        connections: result.connections,
        isCorrect: result.isCorrect,
      });
    }
  }
}

watch(
  () => props.modelValue,
  (newValue) => {
    if (newValue?.connections) restoreConnections(newValue.connections);
  },
  { deep: true }
);

watch(
  connections,
  () => {
    if (!props.isSubmitted) {
      const result = checkAllPairs();
      emit("update:modelValue", {
        connections: connections.value,
        isCorrect: result.isCorrect,
      });
    }
  },
  { deep: true }
);

watch(
  () => props.isSubmitted,
  (newValue) => {
    if (newValue) {
      const result = checkAllPairs();
      emit("update:modelValue", {
        connections: result.connections,
        isCorrect: result.isCorrect,
      });
    }
  }
);

// Click handling
function onItemClick(id: number, side: "left" | "right") {
  // Show correct mode - highlight correct connections
  if (props.showCorrect) {
    handleShowCorrectClick(id, side);
    return;
  }

  // Submitted - no changes allowed
  if (props.isSubmitted) return;

  const clickedItem =
    side === "left"
      ? leftItems.value.find((i) => i.id === id)
      : rightItems.value.find((i) => i.id === id);
  if (!clickedItem) return;

  // If there's a selected connection
  if (selectedConnection.value) {
    handleSelectedConnectionClick(id, side);
    return;
  }

  // Check if clicked item is already connected
  const existingConnection = connections.value.find((conn) =>
    side === "left" ? conn.from === id : conn.to === id
  );

  if (existingConnection) {
    // Select the existing connection for modification
    selectedConnection.value = existingConnection;
    return;
  }

  // No item selected - start new selection
  if (!selectedItem.value) {
    selectedItem.value = { id, side };
    return;
  }

  // Same side - switch or deselect
  if (selectedItem.value.side === side) {
    selectedItem.value = selectedItem.value.id === id ? null : { id, side };
    return;
  }

  // Opposite side - create connection
  const leftId = side === "left" ? id : selectedItem.value.id;
  const rightId = side === "right" ? id : selectedItem.value.id;

  // Remove any existing connections for these items
  connections.value = connections.value.filter(
    (conn) => conn.from !== leftId && conn.to !== rightId
  );

  connections.value.push({ from: leftId, to: rightId });
  selectedItem.value = null;
}

function handleSelectedConnectionClick(id: number, side: "left" | "right") {
  const conn = selectedConnection.value!;

  // Click on connected item - deselect and allow new selection
  if (
    (side === "left" && id === conn.from) ||
    (side === "right" && id === conn.to)
  ) {
    selectedConnection.value = null;
    selectedItem.value = { id, side };
    return;
  }

  // Same side as connection end - swap the connection
  if (side === "left") {
    connections.value = connections.value.map((c) =>
      c.to === conn.to ? { from: id, to: conn.to } : c
    );
  } else {
    connections.value = connections.value.map((c) =>
      c.from === conn.from ? { from: conn.from, to: id } : c
    );
  }
  selectedConnection.value = null;
}

function handleShowCorrectClick(id: number, side: "left" | "right") {
  const clickedItem =
    side === "left"
      ? leftItems.value.find((i) => i.id === id)
      : rightItems.value.find((i) => i.id === id);
  if (!clickedItem) return;

  const correctMatch =
    side === "left"
      ? rightItems.value.find((r) => r.match === clickedItem.match)
      : leftItems.value.find((l) => l.match === clickedItem.match);

  if (correctMatch) {
    const correctConnection =
      side === "left"
        ? { from: clickedItem.id!, to: correctMatch.id! }
        : { from: correctMatch.id!, to: clickedItem.id! };

    // Toggle highlight
    if (
      highlightedCorrectConnection.value?.from === correctConnection.from &&
      highlightedCorrectConnection.value?.to === correctConnection.to
    ) {
      highlightedCorrectConnection.value = null;
    } else {
      highlightedCorrectConnection.value = correctConnection;
    }
  }
}

// SVG line rendering
function getItemPosition(
  item: MatchPair,
  side: "left" | "right"
): { x: number; y: number } | null {
  if (!containerRef.value) return null;
  const containerRect = containerRef.value.getBoundingClientRect();
  const itemEl = containerRef.value.querySelector(
    `[data-item="${item.id}-${side}"]`
  );
  if (!itemEl) return null;

  const itemRect = itemEl.getBoundingClientRect();
  return {
    x:
      side === "left"
        ? itemRect.right - containerRect.left
        : itemRect.left - containerRect.left,
    y: itemRect.top + itemRect.height / 2 - containerRect.top,
  };
}

function renderCurve(x1: number, y1: number, x2: number, y2: number): string {
  const controlOffset = Math.abs(x2 - x1) * 0.4;
  return `M ${x1} ${y1} C ${x1 + controlOffset} ${y1}, ${x2 - controlOffset} ${y2}, ${x2} ${y2}`;
}

const connectionLines = computed(() => {
  if (!containerRef.value) return [];

  return connections.value
    .map((conn) => {
      const leftItem = leftItems.value.find((item) => item.id === conn.from);
      const rightItem = rightItems.value.find((item) => item.id === conn.to);
      if (!leftItem || !rightItem) return null;

      const startPos = getItemPosition(leftItem, "left");
      const endPos = getItemPosition(rightItem, "right");
      if (!startPos || !endPos) return null;

      const isCorrect = isConnectionCorrect(conn);
      const isSelected =
        selectedConnection.value?.from === conn.from &&
        selectedConnection.value?.to === conn.to;
      const isHovered =
        hoveredConnection.value?.from === conn.from &&
        hoveredConnection.value?.to === conn.to;

      // When showing correct answers, hide incorrect user connections
      if (props.showCorrect && !isCorrect) return null;

      let color = COLORS.muted;
      if (props.isSubmitted || props.showCorrect) {
        color = isCorrect ? COLORS.success : COLORS.destructive;
      } else if (isSelected || isHovered) {
        color = COLORS.primary;
      }

      return {
        path: renderCurve(startPos.x, startPos.y, endPos.x, endPos.y),
        from: conn.from,
        to: conn.to,
        color,
        opacity: isSelected || isHovered || props.isSubmitted ? 1 : 0.7,
        strokeWidth: isSelected || isHovered ? 3 : 2,
      };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);
});

const correctConnectionLines = computed(() => {
  if (!props.showCorrect || !containerRef.value) return [];

  const lines: Array<{
    path: string;
    from: number;
    to: number;
    color: string;
  }> = [];

  // Show correct connections for wrong user answers (warning color, dashed)
  connections.value.forEach((conn) => {
    const leftItem = leftItems.value.find((i) => i.id === conn.from);
    const rightItem = rightItems.value.find((i) => i.id === conn.to);
    if (!leftItem || !rightItem) return;

    if (leftItem.match === rightItem.match) return; // Already correct

    const correctRightItem = rightItems.value.find(
      (r) => r.match === leftItem.match
    );
    if (!correctRightItem) return;

    const startPos = getItemPosition(leftItem, "left");
    const endPos = getItemPosition(correctRightItem, "right");
    if (!startPos || !endPos) return;

    lines.push({
      path: renderCurve(startPos.x, startPos.y, endPos.x, endPos.y),
      from: leftItem.id!,
      to: correctRightItem.id!,
      color: COLORS.warning,
    });
  });

  // Highlighted correct connection (primary color, solid)
  if (highlightedCorrectConnection.value) {
    const leftItem = leftItems.value.find(
      (i) => i.id === highlightedCorrectConnection.value!.from
    );
    const rightItem = rightItems.value.find(
      (i) => i.id === highlightedCorrectConnection.value!.to
    );
    if (leftItem && rightItem) {
      const startPos = getItemPosition(leftItem, "left");
      const endPos = getItemPosition(rightItem, "right");
      if (startPos && endPos) {
        lines.push({
          path: renderCurve(startPos.x, startPos.y, endPos.x, endPos.y),
          from: leftItem.id!,
          to: rightItem.id!,
          color: COLORS.primary,
        });
      }
    }
  }

  return lines;
});

const selectedLine = computed(() => {
  if (
    !selectedItem.value ||
    !containerRef.value ||
    !isHoveringOppositeSide.value
  )
    return null;

  // Don't show guide line if already connected
  const isConnected = connections.value.some((conn) =>
    selectedItem.value?.side === "left"
      ? conn.from === selectedItem.value.id
      : conn.to === selectedItem.value.id
  );
  if (isConnected) return null;

  const item =
    selectedItem.value.side === "left"
      ? leftItems.value.find((i) => i.id === selectedItem.value?.id)
      : rightItems.value.find((i) => i.id === selectedItem.value?.id);
  if (!item) return null;

  const pos = getItemPosition(item, selectedItem.value.side);
  if (!pos) return null;

  return renderCurve(pos.x, pos.y, mouseX.value, mouseY.value);
});

const isAllCorrect = computed(() => {
  if (!props.isSubmitted) return false;
  const allCorrect = connections.value.every(isConnectionCorrect);
  const allPairsConnected =
    connections.value.length === props.question.pairs.length;
  return allCorrect && allPairsConnected;
});

const progress = computed(() => ({
  current: connections.value.length,
  total: props.question.pairs.length,
}));

function onConnectionHover(conn: { from: number; to: number }) {
  if (!props.isSubmitted) hoveredConnection.value = conn;
}

function onConnectionLeave() {
  hoveredConnection.value = null;
}
</script>

<template>
  <div class="space-y-4">
    <!-- Question text -->
    <div class="mb-2">
      <MDC
        :value="props.question.question"
        tag="div"
        class="prose dark:prose-invert max-w-none text-base leading-relaxed [&_p]:my-0" />
    </div>

    <!-- Progress indicator -->
    <div
      v-if="!isSubmitted"
      class="flex items-center gap-2 text-sm text-muted-foreground">
      <span>{{ progress.current }} / {{ progress.total }} connected</span>
      <div class="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          class="h-full bg-primary rounded-full transition-all duration-300"
          :style="{ width: `${(progress.current / progress.total) * 100}%` }" />
      </div>
    </div>

    <!-- Main matching area -->
    <div ref="containerRef" class="relative">
      <div class="grid grid-cols-2 gap-6 md:gap-10">
        <!-- Left column -->
        <div class="flex flex-col gap-3">
          <div
            v-for="item in leftItems"
            :key="`left-${item.id}`"
            :data-item="`${item.id}-left`"
            class="group relative flex items-center cursor-pointer rounded-xl p-3 pr-8 transition-all duration-200"
            :class="getItemClasses(item, 'left')"
            @click="onItemClick(item.id, 'left')">
            <!-- Content -->
            <div class="flex-1 min-w-0">
              <template v-if="isImageContent(item.term)">
                <div
                  v-if="getDisplayContent(item.term).src"
                  class="aspect-video max-w-48 mb-2">
                  <img
                    :src="getDisplayContent(item.term).src"
                    :alt="getDisplayContent(item.term).figure || ''"
                    class="w-full h-full object-contain rounded-lg" />
                </div>
                <MDC
                  v-if="getDisplayContent(item.term).figure"
                  :value="getDisplayContent(item.term).figure || ''"
                  tag="span"
                  class="text-sm text-muted-foreground [&_p]:my-0" />
              </template>
              <MDC
                v-else
                :value="item.term"
                tag="span"
                class="text-sm text-foreground [&_p]:my-0" />
            </div>

            <!-- Connection dot (right side) -->
            <div
              class="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full transition-all duration-200"
              :class="getDotClasses(item, 'left')" />
          </div>
        </div>

        <!-- Right column -->
        <div class="flex flex-col gap-3">
          <div
            v-for="item in rightItems"
            :key="`right-${item.id}`"
            :data-item="`${item.id}-right`"
            class="group relative flex items-center cursor-pointer rounded-xl p-3 pl-8 transition-all duration-200"
            :class="getItemClasses(item, 'right')"
            @click="onItemClick(item.id, 'right')">
            <!-- Connection dot (left side) -->
            <div
              class="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full transition-all duration-200"
              :class="getDotClasses(item, 'right')" />

            <!-- Content -->
            <div class="flex-1 min-w-0">
              <template v-if="isImageContent(item.definition)">
                <div
                  v-if="getDisplayContent(item.definition).src"
                  class="aspect-video max-w-48 mb-2">
                  <img
                    :src="getDisplayContent(item.definition).src"
                    :alt="getDisplayContent(item.definition).figure || ''"
                    class="w-full h-full object-contain rounded-lg" />
                </div>
                <MDC
                  v-if="getDisplayContent(item.definition).figure"
                  :value="getDisplayContent(item.definition).figure || ''"
                  tag="span"
                  class="text-sm text-muted-foreground [&_p]:my-0" />
              </template>
              <MDC
                v-else
                :value="item.definition"
                tag="span"
                class="text-sm text-foreground [&_p]:my-0" />
            </div>
          </div>
        </div>
      </div>

      <!-- Connection lines SVG -->
      <svg
        class="absolute inset-0 w-full h-full pointer-events-none"
        style="z-index: 5">
        <!-- User connection lines -->
        <g
          v-for="line in connectionLines"
          :key="`${line.from}-${line.to}`"
          class="cursor-pointer"
          style="pointer-events: auto"
          @mouseenter="onConnectionHover({ from: line.from, to: line.to })"
          @mouseleave="onConnectionLeave">
          <path
            :d="line.path"
            fill="none"
            :stroke="line.color"
            :stroke-width="line.strokeWidth"
            :stroke-opacity="line.opacity"
            stroke-linecap="round"
            class="transition-all duration-200" />
        </g>

        <!-- Correct answer lines (show-correct mode) -->
        <g
          v-for="line in correctConnectionLines"
          :key="`correct-${line.from}-${line.to}`">
          <path
            :d="line.path"
            fill="none"
            :stroke="line.color"
            stroke-width="2"
            :stroke-dasharray="line.color === COLORS.primary ? 'none' : '6,4'"
            stroke-linecap="round"
            class="transition-all duration-200" />
        </g>

        <!-- Active selection guide line -->
        <path
          v-if="selectedLine"
          :d="selectedLine"
          fill="none"
          :stroke="COLORS.primary"
          stroke-width="2"
          stroke-opacity="0.5"
          stroke-dasharray="6,4"
          stroke-linecap="round" />
      </svg>
    </div>

    <!-- Feedback -->
    <QuizFeedback
      :is-submitted="isSubmitted"
      :is-correct="isAllCorrect"
      :feedback="question.feedback" />
  </div>
</template>

<style scoped>
/* Smooth transitions for items */
.group {
  will-change: transform, box-shadow;
}

/* Hover lift effect */
@media (hover: hover) and (pointer: fine) {
  .group:hover {
    transform: translateY(-1px);
  }
}

/* Active press effect */
.group:active {
  transform: translateY(0);
}
</style>
