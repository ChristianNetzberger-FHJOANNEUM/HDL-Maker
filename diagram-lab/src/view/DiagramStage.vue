<script setup lang="ts">
const props = withDefaults(
  defineProps<{ benchWorkspace?: boolean; benchPanelsLocked?: boolean }>(),
  { benchWorkspace: false, benchPanelsLocked: false },
)
import { VueFlow, type NodeDragEvent, type ViewportTransform } from '@vue-flow/core'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import {
  addGraphicPath,
  adoptWire,
  addStroke,
  applyGraphicPathSnapshot,
  applyStrokeSnapshot,
  removeGraphicPath,
  removeGraphicPaths,
  removeStroke,
  removeStrokes,
} from '../core/commands'
import {
  deleteVertexAt,
  findClosestSegment,
  insertVertexOnSegment,
  interactionBoundsBox,
  moveVertexWorld,
  resizeGraphicPathFromPointer,
  resizeHandlesForPath,
  snapshotGraphicPath,
  translateSnapshot,
  type GraphicPathSnapshot,
} from '../core/graphicPathEdit'
import {
  collectiveInteractionBounds,
  collectiveMembersFromPaths,
  collectiveResizeFromPointer,
  collectiveResizeHandles,
  collectiveTranslateSnapshots,
  resizeHandlesCenters,
} from '../core/graphicPathCollectiveEdit'
import {
  collectiveMembersFromStrokes,
  collectiveResizeHandlesForStrokes,
  collectiveResizeStrokesFromPointer,
  collectiveStrokeInteractionBounds,
  collectiveTranslateStrokeSnapshots,
  resizeHandlesCentersForStrokes,
} from '../core/strokeCollectiveEdit'
import {
  resizeHandlesForStroke,
  resizeStrokeFromPointer,
  snapshotStroke,
  strokeDragOrigins,
  strokeGeometryBounds,
  strokeInteractionBounds,
  nudgeStrokeSnapshotsWithObjectSnap,
  type StrokeSnapshot,
} from '../core/strokeObjectEdit'
import {
  geometryBounds,
  GRAPHIC_PATH_HIT_SCREEN_PX,
  hitToleranceWorld,
  worldVertices,
} from '../core/graphicPathGeometry'
import { linePaintFromGraphicPath, linePaintPresentation, type LinePaint } from '../core/graphicPathPaint'
import { buildGraphicPathMarkerPlan } from '../core/pathMarkers/presentation'
import type { GraphicPathMode } from '../core/graphicPathValidation'
import {
  DEFAULT_GRAPHIC_PATH_STYLE,
  normalizeGraphicPathStyle,
  DEFAULT_GRAPHIC_PATH_FILL_COLOUR,
  graphicPathFillState,
} from '../core/graphicPathDefaults'
import GraphicPathAppearancePanel from './appearance/GraphicPathAppearancePanel.vue'
import StrokeAppearancePanel from './appearance/StrokeAppearancePanel.vue'
import BlockAppearancePanel from './appearance/BlockAppearancePanel.vue'
import { createAppearanceContinuousGesture, type AppearanceGestureHost } from './appearance/appearanceGesture'
import { inkStrokePath } from '../core/inkOutline'
import { inkPaintFromStroke } from '../core/strokeInkPaint'
import {
  appendGraphicPathVertex,
  GRAPHIC_PATH_DRAW_HINT,
  shouldClosePolygon,
  startGraphicPathDraft,
  tryCommitGraphicPathDraft,
  undoGraphicPathStep,
  type GraphicPathDraft,
} from '../core/graphicPathTool'
import {
  blockIdAtPoint,
  paintZIndex,
  reorderBlockInLayer,
  setBlockDiagramRole,
  setBlockLocked,
  setGraphicPathsLocked,
  setStrokesLocked,
  setBlockRenderLayer,
  sortedBlockIdsForPaint,
  type StackOp,
} from '../core/arrangement'
import {
  createId,
  parseDocument,
  serialize,
  type DiagramDocument,
  type Point,
  type Port,
  type PortSide,
  type RenderLayer,
  type StrokePattern,
  type SymbolDefinition,
} from '../core/document'
import {
  BLOCK_TEMPLATES,
  type BlockTemplate,
  type Fragment,
  blockTextFormat,
  captureFragment,
  captureGraphicPathFragment,
  captureStrokeFragment,
  deleteBlocks,
  duplicateBlocks,
  duplicateGraphicPaths,
  duplicateStrokes,
  duplicateGroup,
  fragmentHasPasteableContent,
  emptyDocument,
  groupBlocks,
  pasteFragment,
  placeTemplate,
  addPortAt,
  borderPlacement,
  nearestBlockBorder,
  placePort,
  placeGuidedPort,
  removeUnwiredPort,
  renameInstancePort,
  unusedPortName,
  resizeBox,
  resizeBoxProportional,
  resizeBoxUniform,
  symbolResizePreservesAspect,
  blockUniformResizeEligible,
  selectionUniformGroupResizeAnchor,
  applyUniformGroupResize,
  applyFreeGroupResize,
  groupResizeMode,
  resizeHandleCenter,
  GROUP_UNIFORM_RESIZE_HANDLES,
  RESIZE_HANDLES,
  setBlockFields,
  setBlockTypography,
  resetBlockTypography,
  setPortDirection,
  setBlockTextFormat,
  resetBlockStyle,
  setGraphicPathStyle,
  resetGraphicPathStyle,
  setStrokeAppearance,
  resetStrokeAppearance,
  setDisplayTextOffset,
  setNameOffset,
  setSegmentLabelsVisible,
  snapBlocks,
  snapValue,
  DUPLICATE_OFFSET,
  ungroup,
  type ResizeHandle,
} from '../core/edit'
import {
  applyGraphicPathFillColour,
  applyGraphicPathFillNoFill,
  applyGraphicPathFillOpacity,
  graphicPathFillDisabled,
} from '../core/appearance/graphicPathFillAppearance'
import {
  applyGraphicPathLineStrokeColour,
  applyGraphicPathLineStrokeOpacity,
  applyGraphicPathLineStrokePattern,
  applyGraphicPathLineStrokeWidth,
} from '../core/appearance/graphicPathLineAppearance'
import {
  applyGraphicPathMarkerEndpoint,
  applyGraphicPathMarkerShape,
  applyGraphicPathMarkerSize,
  applyGraphicPathMarkerSizeMode,
} from '../core/appearance/graphicPathMarkerAppearance'
import {
  applyFreehandStrokeBrushSize,
  applyFreehandStrokeColour,
  applyFreehandStrokeOpacity,
} from '../core/appearance/freehandStrokeAppearance'
import {
  applyBlockFillColour,
  applyBlockFillOpacity,
  applyBlockFillTransparent,
  applyBlockStrokeColour,
  applyBlockStrokeOpacity,
  applyBlockStrokePattern,
  applyBlockStrokeWidth,
  applyBlockTextColour,
  overlayBlockLiveOpacityPreview,
} from '../core/appearance/blockAppearance'
import {
  boundsOfBlocks,
  expandSelectionToCompleteGroups,
  groupMatchingSelection,
  groupsWhollyContainedInSelection,
  primaryGroupForBlock,
  renameGroup,
} from '../core/groups'
import {
  DEFAULT_EDITOR_PREFERENCES,
  loadEditorPreferences,
  normalizeSpacing,
  saveEditorPreferences,
  sanitizeEditorPreferences,
  SPACING_PRESETS,
  type EditorPreferences,
} from '../core/preferences'
import {
  continuousGuideU,
  findSymbolGuide,
  guidedPinPoint,
  guidedPortLabelPlacement,
  isGuidedPin,
  labelPlacement,
  moveBlock,
  moveBlocksGroup,
  orthogonalTo,
  pinPoint,
  portAnchor,
  projectOntoEllipseGuide,
  radialLeadSegment,
  resolveGuidedPortModel,
  scaleEllipseGuide,
} from '../core/geometry'
import { netFixture } from '../core/fixture'
import { exportSheetSvg } from '../export/sheetSvgExport'
import {
  clipboardClaimsFragment,
  fragmentsStructurallyEqual,
  parseFragmentFromClipboardText,
  readFragmentFromDataTransfer,
  writeFragmentToDataTransfer,
} from '../core/clipboardFragment'
import {
  clipboardHasImage,
  importArtworkToSheet,
  importPlainTextToSheet,
  readClipboardImageBytes,
} from '../core/importArtwork'
import {
  addNameLabel,
  commitWire,
  connectFreeEnd,
  deleteSegment,
  labelText,
  mergeNets,
  mergeNetsByName,
  moveJunction,
  nameCollisions,
  netsNamed,
  netPortIds,
  placeFreeEnd,
  placeLabelAt,
  placeSpan,
  probeConnectFreeEnd,
  probeWire,
  renameNet,
  removeSegmentNameLabels,
  resetLabelPosition,
  isNameLabel,
  labelTextFormat,
  setLabelDisplayText,
  setLabelTextFormat,
  setLabelTypography,
  resetLabelTypography,
  setRouted,
  snapTarget,
  freeEndContinuationHit,
  isFreeEndContinuationStart,
  type LabelTextFormat,
  type SnapHit,
} from '../core/nets'
import {
  beginMathRequest,
  endMathConsumer,
  isMathRequestCurrent,
  renderMath,
  type MathRenderResult,
} from '../core/mathRender'
import { renderFormattedText, renderPlainDisplayText, type FormattedTextResult } from '../core/formattedTextRender'
import {
  blockDisplayEm,
  blockDisplayTextAlign,
  labelDisplayEm,
  labelDisplayTextAlign,
  wireLabelAnchorDx,
  BLOCK_DISPLAY_DEFAULT_EM,
  LABEL_DISPLAY_DEFAULT_EM,
} from '../core/textTypography'
import type { TextAlign } from '../core/textTypography'
import { resolvePortDirection, symbolPinForPort, type PortDirection } from '../core/portDirection'
import {
  automaticNetStatus,
  connectedSegmentGroups,
  diagramArrowheadDefault,
  effectiveArrowheadMode,
  resetSegmentArrowheads,
  segmentArrowMarkers,
  setDiagramArrowheadDefault,
  setSegmentArrowheads,
  type ArrowheadDiagramDefault,
  type ArrowheadSegmentOverride,
} from '../core/wireArrowheads'
import {
  diagramPortMarkerVisibility,
  setDiagramPortMarkerVisibility,
  shouldShowPortMarker,
  type PortMarkerVisibility,
} from '../core/portMarkerVisibility'
import { finishFree, undoWireStep, wireClick, type WireDraft } from '../core/wiretool'
import { orthogonalize } from '../core/orthogonalize'
import { sampleDocument } from '../core/sample'
import { symbolSheet } from '../core/symbolsheet'
import { defineSymbol, instantiateSymbol, moveSymbolPort, removeSymbolPort, symbolDiagnostics } from '../core/symbols'
import { auditAssets } from '../core/assets'
import { acceptanceSheet, benchSheet } from '../core/acceptance'
import {
  BENCHGEN_SIZES,
  estimateBenchCounts,
  generateBenchDocument,
  type BenchGeometry,
  type BenchGenSize,
  type BenchTopology,
  type BenchWiring,
} from '../core/benchgen'
import {
  addComponent,
  componentById,
  createProject,
  documentById,
  instancesOf,
  instantiateComponent,
  removeComponent,
  validateProject,
  type DiagramProject,
  type InstanceStep,
  type ProjectResult,
} from '../core/component'
import {
  duplicateComponent,
  expandComponent,
  extractComponent,
  makeUnique,
  previewExpand,
  previewExtract,
  renameComponent,
  type ExpandPreview,
  type ExtractPreview,
} from '../core/hierarchy'
import { g1g2AcceptanceProject, h1aAcceptanceProject, JsonProjectStorage, parseProject, sampleProject, serializeProject } from '../core/project'
import { TransactionManager } from '../core/transaction'
import { getBlockPlacementPreviewMovedIds, setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'
import {
  beginPreviewAttributionSample,
  recordPreviewAttributionPhase,
  timePreviewAttributionPhase,
} from '../core/previewAttributionTiming'
import {
  recordFlowNodesFullEvaluation,
  recordLabelsFullEvaluation,
  recordPresentationCacheCapture,
  recordScopedFlowNodesEvalBypass,
  recordSkippedFullRebindOnPreview,
  recordWiresFullEvaluation,
} from '../core/presentationPublicationInstrumentation'
import { digitalProject, generalProject, signalProject } from '../core/references'
import {
  addBoundPin,
  addInterfacePort,
  bindInterfacePort,
  classifyPortDelete,
  componentOwningBlock,
  createImplementation,
  interfaceDiagnostics,
  logicalPortName,
  moveInterfacePort,
  openAsDiagram,
  removeInterfacePort,
  renameInterfacePort,
} from '../core/interface'
import { commitSymbolUpdate, detachInstance, dropPortWires, prepareSymbolUpdate, rebindPort, type UpdatePreview } from '../core/migration'
import { builtinLibraries } from '../core/catalog'
import {
  adoptLibrarySymbol,
  duplicateDefinition,
  emptyUserLibrary,
  mergeLibrary,
  parseLibrary,
  placeLibrarySymbol,
  removeLibrarySymbol,
  publishSymbolRevision,
  saveSymbolToLibrary,
  serializeLibrary,
  sameSymbolBody,
  cloneSymbol,
  type LibraryDiagnostic,
  type SymbolLibrary,
} from '../core/library'
import { exportBlockAsLibrarySymbol } from '../core/libraryExport'
import {
  librarySymbolEditDraft,
  pullDraftFromScratch,
  scratchDocumentForDraft,
  type LibrarySymbolEditDraft,
} from '../core/symbolEditDraft'
import { defaultSymbolNameFromBlock, palettePreviewFromSymbol } from '../core/symbolInstanceDefaults'
import { createBrowserLibraryStorage } from '../core/indexedDbLibraryStorage'
import { EditSession } from '../core/session'
import { attachD5d0cStageHooks } from '../bench/d5d0cStageHooks'
import { c2eMark, recordGesturePreviewCall, recordRebindAfterProject } from '../core/c2eInstrumentation'
import {
  recordFlowNodesComputedEval,
  recordLabelsComputedEval,
  recordStageViewportSet,
  recordWiresComputedEval,
  recordWorldStyleComputedEval,
} from '../core/renderPipelineInstrumentation'
import {
  breadcrumbs,
  contentBounds,
  descend,
  parentLocation,
  resolveLocation,
  rootLocation,
  sharedDefinitionLabel,
  type HierarchyLocation,
} from '../core/navigate'
import {
  closeSheetTab as closeSheetTabModel,
  ensureOpenSheetTab,
  initialSheetTabs,
  locationForSheetTab,
  pickTabAfterClose,
  sheetTabKeyFromLocation,
  sheetTabLabelForDocument,
  viewMemoryKeyForLocation,
  type SheetTabState,
} from '../core/sheetTabs'
import { GestureCloseLatch, actionForRedoWhileGesturing } from './gestureGuard'
import {
  applyMixedShiftDragDuplicateCommit,
  applyMixedShiftDragDuplicatePreview,
  captureSelectionFragment,
  captureSelectionForCopy,
  planDelete,
  planDuplicate,
  planLockUnlock,
  planPaste,
  type MixedShiftDragDuplicatePreviewState,
  type OperationApplyResult,
  type OperationPlan,
} from '../core/universalObjectOperations'
import { refsPermittedForOperation, selectionSupportsOperation } from '../core/selectionCapabilities'
import {
  NUDGE_STEP_WORLD,
  applyMixedMoveFromBaselines,
  captureMixedMoveBaselines,
  effectivePointerMoveDelta,
  movableUnionTopLeft,
  planMixedNudge,
  type GeometryPlan,
  type MixedMoveBaselines,
  type MovableBBox,
} from '../core/universalGeometryOperations'
import { createUniversalSelectionOwner } from './universalSelectionOwner'
import { applyCanonicalObjectClick } from './canonicalObjectClick'
import {
  applyBlockGroupExpansion,
  marqueeCandidateRefs,
  selectAllUnlockedObjectRefs,
} from '../core/selectionCandidates'
import {
  idsOfKind,
  mergeHomogeneousKindIds,
  normalizeRefs,
  removeKind,
  type ObjectRef,
} from '../core/universalSelection'
import { isMixedKindSelection } from '../core/selectionCapabilities'
import {
  allowMarquee,
  blockDragMode,
  pointerShiftKey,
  chooseTool as nextTool,
  explicitLockedSelectionRequested,
  includeObjectInMarqueeSelection,
  duplicateDragMoved,
  isDoublePress,
  isTextEditingTarget,
  panOnDragButtons,
  blockSelectAllBlockedByGesture,
  isSelectAllChord,
  nextEscapeAction,
  resolveSelectAllKeyboardZone,
  selectAllKeyboardAction,
  selectAllUnlockedBlockIds,
  shouldBeginViewPan,
  spaceReleaseAction,
  wireDrawingShortcut,
  type EditorTool,
  type PressStamp,
} from './interactionPolicy'
import HierarchyTree from './HierarchyTree.vue'
import { JsonRecordStorage, diagramName, jsonFileName } from '../core/storage'
import BlockNode from './BlockNode.vue'
import FlowBridge from './FlowBridge.vue'
import {
  buildAllFlowNodes,
  buildAllLabels,
  buildAllWires,
  type DiagramPresentationContext,
  type FlowNodeDescriptor,
  type LabelPresentation,
  type WirePresentation,
} from './diagramPresentationBuild'
import {
  captureScopedPresentationFromFull,
  publishScopedBlockPlacementPreview,
  resetScopedPresentation,
  type ScopedPresentationBuckets,
} from './scopedPresentationPublish'
import SymbolEditor from './SymbolEditor.vue'
import SymbolFace, { type FacePin } from './SymbolFace.vue'
import SymbolPalette from './SymbolPalette.vue'

type Tool = EditorTool
type BendDrag = { segmentId: string; xEdge: number; yEdge: number; originX: number; originY: number; axis: 'x' | 'y' | null }
type SpanDrag = { segmentId: string; edge: number; horizontal: boolean; origin: number; pointer: Point }
type FreeEndDrag = { segmentId: string; which: 'start' | 'end' }
type Drag = {
  origin: Map<string, Point>
  sourceIds: string[]
  baseX: number
  baseY: number
  /** World-space pointer at drag start — canonical preview Δ (not Vue Flow node.position). */
  pointerOrigin: Point
  cancelled: boolean
  mode: 'move' | 'duplicate'
  /** When duplicating a complete group selection, preserve group metadata in preview. */
  duplicateGroupId: string | null
  /** Last preview’s created block ids (duplicate mode). */
  createdIds: string[]
  lastDx: number
  lastDy: number
}
type ResizeDragKind = 'block' | 'group-uniform' | 'group-free' | 'multi-uniform'

type ResizeDrag = {
  kind: ResizeDragKind
  blockId: string
  handle: ResizeHandle
  origin: { x: number; y: number; width: number; height: number }
  members: Array<{ id: string; origin: { x: number; y: number; width: number; height: number } }>
  cancelled: boolean
}
type Marquee = { x: number; y: number; width: number; height: number; shift: boolean; alt: boolean }
type ContextMenu =
  | { kind: 'block'; blockId: string; x: number; y: number }
  | { kind: 'graphicPath'; pathIds: string[]; x: number; y: number }
  | { kind: 'stage'; x: number; y: number }

const doc = ref<DiagramDocument>(emptyDocument())
const tool = ref<Tool>('select')
const spaceHeld = ref(false)
const viewport = ref<ViewportTransform>({ x: 0, y: 0, zoom: 1 })
const status = ref('New diagram.')
const selectedPort = ref<string | null>(null)
const portPreview = ref<{ x: number; y: number; side: PortSide; t: number } | null>(null)
/** S5b.2: port snap target while dragging a free wire end. */
const freeEndSnapPort = ref<{ portId: string; x: number; y: number; allow: boolean } | null>(null)
/** Interaction context only (marquee / Ctrl+A zone); not a second selection owner (UA1e.1a). */
const selectionDomain = ref<'blocks' | 'graphicPaths' | 'strokes'>('blocks')
const universalSelection = createUniversalSelectionOwner({ interactionSelectionDomain: selectionDomain })
/** UA1e.1a canonical selection (view state, not document). */
const canonicalSelection = universalSelection.canonical
const selected = universalSelection.selected
const selectedStrokeIds = universalSelection.selectedStrokeIds
const selectedGraphicPathIds = universalSelection.selectedGraphicPathIds
const selectedGraphicVertexIndex = ref<number | null>(null)
type GraphicPathEditMode = 'object' | 'vertex'
const graphicPathEditMode = ref<GraphicPathEditMode>('object')
function clearStrokeSelection(resetDomain = false): void {
  if (idsOfKind(canonicalSelection.value, 'stroke').length > 0) {
    universalSelection.setCanonical(removeKind(canonicalSelection.value, 'stroke'))
  }
  if (resetDomain && selectionDomain.value === 'strokes') selectionDomain.value = 'blocks'
}

function normalizeStrokeSelection(sheet: DiagramDocument): void {
  const kept = canonicalSelection.value.filter(
    (ref) => ref.kind !== 'stroke' || sheet.strokes.some((stroke) => stroke.id === ref.id),
  )
  universalSelection.setCanonical(kept)
  if (idsOfKind(kept, 'stroke').length === 0 && selectionDomain.value === 'strokes') {
    selectionDomain.value = 'blocks'
  }
}

function unlockedStrokeIds(ids: Iterable<string>): string[] {
  const out: string[] = []
  for (const id of ids) {
    const stroke = doc.value.strokes.find((item) => item.id === id)
    if (stroke && !stroke.locked) out.push(id)
  }
  return out
}

function unlockedBlockIds(ids: Iterable<string>): string[] {
  const out: string[] = []
  for (const id of ids) {
    const block = doc.value.blocks.find((item) => item.id === id)
    if (block && !block.locked) out.push(id)
  }
  return out
}

function strokeIdsForDuplicate(ids: Iterable<string>): string[] {
  return [...ids].filter((id) => doc.value.strokes.some((stroke) => stroke.id === id))
}

function focusStrokeSelection(ids: string[], replace = true): void {
  if (ids.length === 0) {
    clearStrokeSelection(true)
    return
  }
  selectionDomain.value = 'strokes'
  selectedPort.value = null
  selectedSegment.value = null
  if (replace) {
    universalSelection.setCanonical(ids.map((id) => ({ kind: 'stroke', id }) as ObjectRef))
  } else {
    universalSelection.setCanonical(mergeHomogeneousKindIds(canonicalSelection.value, 'stroke', ids))
  }
}

function toggleStrokeInSelection(strokeId: string): void {
  universalSelection.toggleCanonical({ kind: 'stroke', id: strokeId })
  selectedPort.value = null
  selectedSegment.value = null
  if (selectedStrokeIds.value.size === 0 && !isMixedKindSelection(canonicalSelection.value)) {
    selectionDomain.value = 'blocks'
  }
}

function strokeIsSelected(strokeId: string): boolean {
  return selectedStrokeIds.value.has(strokeId)
}

function selectAllUnlockedStrokeIds(): void {
  focusStrokeSelection(doc.value.strokes.filter((stroke) => stroke.locked !== true).map((stroke) => stroke.id))
}

function clearGraphicPathSelection(resetDomain = false): void {
  if (idsOfKind(canonicalSelection.value, 'graphicPath').length > 0) {
    universalSelection.setCanonical(removeKind(canonicalSelection.value, 'graphicPath'))
  }
  selectedGraphicVertexIndex.value = null
  graphicPathEditMode.value = 'object'
  if (resetDomain) selectionDomain.value = 'blocks'
}

function normalizeGraphicPathSelection(sheet: DiagramDocument): void {
  const kept = canonicalSelection.value.filter(
    (ref) => ref.kind !== 'graphicPath' || sheet.graphicPaths.some((path) => path.id === ref.id),
  )
  universalSelection.setCanonical(kept)
  const pathCount = idsOfKind(kept, 'graphicPath').length
  if (pathCount === 0 && selectionDomain.value === 'graphicPaths') selectionDomain.value = 'blocks'
  if (pathCount !== 1) setGraphicPathObjectEdit()
}

function unlockedGraphicPathIds(ids: Iterable<string>): string[] {
  const out: string[] = []
  for (const id of ids) {
    const path = doc.value.graphicPaths.find((item) => item.id === id)
    if (path && !path.locked) out.push(id)
  }
  return out
}

function adoptSelectionAfterClipboard(adopt: () => void): void {
  adopt()
  stopGraphicPathGestures()
  stopStrokeGestures()
  gestureLatch.reset()
  focusDiagramSurface()
}

function focusGraphicPathSelection(ids: string[], replace = true, preserveEditMode = false): void {
  if (ids.length === 0) {
    clearGraphicPathSelection(true)
    return
  }
  selectionDomain.value = 'graphicPaths'
  selectedPort.value = null
  selectedSegment.value = null
  if (replace) {
    universalSelection.setCanonical(ids.map((id) => ({ kind: 'graphicPath', id }) as ObjectRef))
    if (!preserveEditMode) setGraphicPathObjectEdit()
  } else {
    universalSelection.setCanonical(mergeHomogeneousKindIds(canonicalSelection.value, 'graphicPath', ids))
    if (!preserveEditMode) setGraphicPathObjectEdit()
  }
}

function toggleGraphicPathInSelection(pathId: string): void {
  universalSelection.toggleCanonical({ kind: 'graphicPath', id: pathId })
  selectedPort.value = null
  selectedSegment.value = null
  setGraphicPathObjectEdit()
  if (selectedGraphicPathIds.value.size === 0 && !isMixedKindSelection(canonicalSelection.value)) {
    selectionDomain.value = 'blocks'
  }
}

function graphicPathIsSelected(pathId: string): boolean {
  return selectedGraphicPathIds.value.has(pathId)
}

function selectAllUnlockedGraphicPathIds(): void {
  focusGraphicPathSelection(
    doc.value.graphicPaths.filter((path) => path.locked !== true).map((path) => path.id),
  )
}

function applyCanonicalObjectRefs(refs: ObjectRef[]): void {
  universalSelection.setCanonical(refs)
  selectedPort.value = null
  selectedSegment.value = null
  if (idsOfKind(refs, 'graphicPath').length !== 1) setGraphicPathObjectEdit()
}

function expandMarqueeBlockGroups(refs: readonly ObjectRef[]): ObjectRef[] {
  return applyBlockGroupExpansion(doc.value, refs, (ids) => expandSelectionToCompleteGroups(doc.value, ids))
}

/** UA1e.1c — general object select context (D3: not vertex/symbol edit). */
function generalDiagramObjectSelectAllActive(): boolean {
  if (editingSymbol.value) return false
  if (graphicPathEditMode.value !== 'object') return false
  return true
}

function commitUniversalMarquee(box: Marquee): void {
  const x1 = Math.min(box.x, box.x + box.width)
  const y1 = Math.min(box.y, box.y + box.height)
  const x2 = Math.max(box.x, box.x + box.width)
  const y2 = Math.max(box.y, box.y + box.height)
  const hits = marqueeCandidateRefs(doc.value, { x1, y1, x2, y2 }, box.alt)
  const withGroups = expandMarqueeBlockGroups(hits)
  if (box.shift) {
    applyCanonicalObjectRefs(expandMarqueeBlockGroups(normalizeRefs([...canonicalSelection.value, ...withGroups])))
  } else {
    applyCanonicalObjectRefs(withGroups)
  }
}

function applyUniversalSelectAll(): void {
  const refs = selectAllUnlockedObjectRefs(doc.value)
  applyCanonicalObjectRefs(expandMarqueeBlockGroups(refs))
}

function setGraphicPathObjectEdit(): void {
  graphicPathEditMode.value = 'object'
  selectedGraphicVertexIndex.value = null
}

function setGraphicPathVertexEdit(): void {
  graphicPathEditMode.value = 'vertex'
}

function toggleGraphicPathEditMode(): void {
  if (graphicPathEditMode.value === 'object') {
    setGraphicPathVertexEdit()
    status.value = 'Vertex editing — round handles.'
  } else {
    setGraphicPathObjectEdit()
    status.value = 'Object editing — resize handles.'
  }
}

function uiGraphicPathObjectMode(): void {
  setGraphicPathObjectEdit()
  status.value = 'Object editing — resize handles.'
}

function uiGraphicPathVertexMode(): void {
  setGraphicPathVertexEdit()
  status.value = 'Vertex editing — round handles.'
}
const graphicPathMode = ref<GraphicPathMode>('polyline')
const graphicPathDraft = ref<GraphicPathDraft | null>(null)
const graphicPathDraftDocumentId = ref<string | null>(null)
const graphicPathCursor = ref<Point | null>(null)
let graphicFreePress: PressStamp | null = null
const preview = ref<Point[] | null>(null)
const drawing = ref<Array<Point & { pressure: number }> | null>(null)
const marquee = ref<Marquee | null>(null)
/** Canonical editor prefs (P4b) — not document state; localStorage for Diagram-Lab. */
const prefs = ref<EditorPreferences>(loadEditorPreferences())
const preferencesOpen = ref(false)
/** Frozen snap policy for the open document gesture (P4b mid-gesture safety). */
let gestureSnap: { enabled: boolean; spacing: number } | null = null

const snapOn = computed({
  get: () => prefs.value.snapEnabled,
  set: (value: boolean) => patchPrefs({ snapEnabled: value }),
})
const showGrid = computed({
  get: () => prefs.value.gridVisible,
  set: (value: boolean) => patchPrefs({ gridVisible: value }),
})

function activeSnapEnabled(): boolean {
  return gestureSnap?.enabled ?? prefs.value.snapEnabled
}

function activeSnapSpacing(): number {
  return gestureSnap?.spacing ?? prefs.value.snapSpacing
}

function patchPrefs(patch: Partial<EditorPreferences>): void {
  const next = sanitizeEditorPreferences({ ...prefs.value, ...patch })
  prefs.value = next
  saveEditorPreferences(next)
}

function resetPrefsToDefaults(): void {
  prefs.value = { ...DEFAULT_EDITOR_PREFERENCES }
  saveEditorPreferences(prefs.value)
}

function commitSpacingField(field: 'gridSpacing' | 'snapSpacing', event: Event): void {
  const input = event.target as HTMLInputElement
  const fallback = field === 'gridSpacing' ? prefs.value.gridSpacing : prefs.value.snapSpacing
  const next = normalizeSpacing(input.value, fallback)
  input.value = String(next)
  patchPrefs({ [field]: next })
  input.blur()
}

function commitPrefsFlag(field: 'gridVisible' | 'snapEnabled', event: Event): void {
  const input = event.target as HTMLInputElement
  patchPrefs({ [field]: input.checked })
  input.blur()
}
const stageEl = ref<HTMLElement | null>(null)
const fileEl = ref<HTMLInputElement | null>(null)
const artworkFileEl = ref<HTMLInputElement | null>(null)
const canUndo = ref(false)
const canRedo = ref(false)
const interfaceFocus = ref<string | null>(null)
const openAsBlock = ref<string | null>(null)
const contextMenu = ref<ContextMenu | null>(null)
const extractPlan = ref<ExtractPreview | null>(null)
const expandPlan = ref<ExpandPreview | null>(null)
const makeUniqueDialog = ref<{ blockId: string; name: string } | null>(null)
const componentName = ref('Processing')
const interfaceName = ref('in')
const interfaceSide = ref<PortSide>('left')
const fitToken = ref(0)
const wireDraft = ref<WireDraft | null>(null)
const wireHover = ref<Point>({ x: 0, y: 0 })
const hoveredPortId = ref<string | null>(null)
/** Client-space stamp for free-space double-press stub finish (PointerEvent.detail is always 0). */
let wireFreePress: PressStamp | null = null
const selectedSegment = ref<string | null>(null)
const selectedEdge = ref(0)
const mergeFrom = ref<string | null>(null)
const editingSymbol = ref<string | null>(null)
const librarySymbolDraft = ref<LibrarySymbolEditDraft | null>(null)
let librarySymbolDraftSession: EditSession | null = null
let librarySymbolScratch: DiagramDocument | null = null
const symbolEditor = ref<{
  removeSelected: () => boolean
  finishPolygon: () => boolean
  cancelDraft: () => boolean
  abandonGesture: () => void
} | null>(null)
const flowBridge = ref<{
  setViewport: (next: ViewportTransform) => void
  applyWheelZoom: (event: WheelEvent, stageRect: DOMRect) => void
} | null>(null)
const storage = new JsonRecordStorage()
const projectStorage = new JsonProjectStorage()
const libraryStorage = createBrowserLibraryStorage()
const builtins = builtinLibraries()
const userLibrary = ref<SymbolLibrary>(emptyUserLibrary())
const libraryDiagnostics = ref<LibraryDiagnostic[]>([])
const libraryFile = ref<HTMLInputElement | null>(null)
const zoomToken = ref(0)
/** Session-remembered Σ dialog settings (D5d.0-A-Fix2). Not persisted across reloads. */
const benchGenOpen = ref(false)
const benchGenTopology = ref<BenchTopology>('C')
const benchGenBlocks = ref<BenchGenSize>(50)
const benchGenSeed = ref(1)
const benchGenGeometry = ref<BenchGeometry>('simple')
const benchGenWiring = ref<BenchWiring>('stubs')
const benchGenEstimate = computed(() =>
  estimateBenchCounts({
    topology: benchGenTopology.value,
    blocks: benchGenBlocks.value,
    seed: benchGenSeed.value,
    geometry: benchGenGeometry.value,
    wiring: benchGenWiring.value,
  }),
)
let clip: Fragment | null = null
/** Set when Ctrl+C copies blocks; consumed by the `copy` event to publish the OS clipboard. */
let stageCopyPublish = false
/** Increments on each paste so copies do not stack on the same point (D5c.3). */
let clipPasteCount = 0
let drag: Drag | null = null
let resizeDrag: ResizeDrag | null = null
const resizing = ref(false)
let portDrag: {
  portId: string
  side: PortSide
  t: number
  placed: boolean
  cancelled: boolean
  /** Guided-port drag baseline (A2-P1); absent for side/free placement. */
  guided?: { lastU: number; guideU: number | undefined }
} | null = null
/** Reactive handle for port-drag marker visibility (portDrag is non-reactive). */
const portDragPortId = ref<string | null>(null)
let bendDrag: BendDrag | null = null
let spanDrag: SpanDrag | null = null
let freeEndDrag: FreeEndDrag | null = null
let junctionDrag: { id: string; originX: number; originY: number; pointer: Point } | null = null
let graphicPathBodyDrag: {
  anchorPathId: string
  pathIds: string[]
  origins: Map<string, GraphicPathSnapshot>
  startWorld: Point
  documentId: string
  cancelled: boolean
  mode: 'move' | 'duplicate'
  lastDx: number
  lastDy: number
  createdIds: string[]
  pointerId: number
  captureEl: Element | null
} | null = null
let graphicPathVertexDrag: {
  pathId: string
  vertexIndex: number
  origin: GraphicPathSnapshot
  documentId: string
  cancelled: boolean
} | null = null
let graphicPathResizeDrag: {
  pathIds: string[]
  members: ReturnType<typeof collectiveMembersFromPaths>
  handle: ResizeHandle
  originInteraction: { x: number; y: number; width: number; height: number }
  documentId: string
  cancelled: boolean
} | null = null
let strokeBodyDrag: {
  anchorStrokeId: string
  strokeIds: string[]
  origins: Map<string, StrokeSnapshot>
  startWorld: Point
  documentId: string
  cancelled: boolean
  mode: 'move' | 'duplicate'
  lastDx: number
  lastDy: number
  createdIds: string[]
  pointerId: number
  captureEl: Element | null
} | null = null
/** UA1e.1b — defer normal click replace while mixed (pointerdown must not start drag or replace). */
let mixedKindClickPending: {
  ref: ObjectRef
  clientX: number
  clientY: number
  locked: boolean
  maxMove: number
  /** Frozen at pointerdown — later Shift changes do not retarget the gesture. */
  gestureIntent: 'move' | 'duplicate'
  /** Shift+duplicate pending: additive click already applied on pointerdown (P4 Fix-2). */
  additiveSelectionOnPointerDown: boolean
} | null = null
/** After a mixed block pointer gesture exceeds drag threshold, ignore the following Vue Flow node-click. */
let mixedBlockGestureClickSuppressed = false
let lastMixedBlockPointerDown: { x: number; y: number } | null = null
let mixedBodyDrag: {
  mode: 'move' | 'duplicate'
  movable: ObjectRef[]
  baselines: MixedMoveBaselines
  baselineAnchor: MovableBBox
  pointerOrigin: Point
  documentId: string
  cancelled: boolean
  lastDx: number
  lastDy: number
  pointerId: number
  sourceSelectionRefs?: ObjectRef[]
  duplicatePreview?: MixedShiftDragDuplicatePreviewState
} | null = null
const mixedKindClickWindowCapture = { capture: true }
const mixedBodyWindowCapture = { capture: true }

let strokeResizeDrag: {
  strokeIds: string[]
  members: ReturnType<typeof collectiveMembersFromStrokes>
  handle: ResizeHandle
  originInteraction: { x: number; y: number; width: number; height: number }
  documentId: string
  cancelled: boolean
} | null = null
let labelDrag: {
  labelId: string
  origin: {
    edge: number
    distance: number
    offset: number
    shiftX: number
    shiftY: number
  }
  cancelled: boolean
} | null = null
/** P3a: drag of the P2 display-text group relative to the block centre. */
let displayTextDrag: {
  blockId: string
  originX: number
  originY: number
  startClientX: number
  startClientY: number
  cancelled: boolean
} | null = null
/** A2-P7b: drag instance name relative to default anchor. */
let nameDrag: {
  blockId: string
  originX: number
  originY: number
  startClientX: number
  startClientY: number
  cancelled: boolean
} | null = null
/** Prevents double commit/cancel from late pointerup / lostpointercapture (D5b.4). */
const gestureLatch = new GestureCloseLatch()
/** Bumped on focus loss so a racing pointerup can still cancel instead of commit (D5b.4a E3). */
let focusLossToken = 0
/** Viewport pan over the world SVG (MMB / Space+LMB) — does not touch wire draft (D5b.5b). */
let viewPan: {
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
  moved: boolean
} | null = null
let spacePanMoved = false
let lastPointerClient: { x: number; y: number } | null = null

/** Sheet-only history when no project is open (Example, Symbols, …). */
const sheetSession = new EditSession(
  () => doc.value,
  (next) => {
    doc.value = next
  },
)

/**
 * One TransactionManager per open project (D5b.3).
 * Sheet edits and project commands share this history. No DocumentSessions / ProjectSession.
 */
let transactions: TransactionManager | null = null

function bindTransactions(created: DiagramProject): void {
  project.value = created
  transactions = new TransactionManager({
    get: () => {
      const current = project.value
      if (!current) throw new Error('The project is not open.')
      return current
    },
    set: (next) => {
      project.value = next
    },
  })
}

function clearTransactions(): void {
  transactions = null
}

/** Active sheet id for project edits — keep navigation and doc in sync (D5b.3). */
function activeSheetId(): string {
  if (navigation.value?.documentId) return navigation.value.documentId
  const current = project.value
  if (current) return current.rootDocumentId
  return doc.value.id
}

/** Re-bind the transaction manager if hot reload cleared the module slot while a project is open. */
function ensureProjectTransactions(): TransactionManager | null {
  const current = project.value
  if (!current) return null
  if (!transactions) bindTransactions(current)
  return transactions
}

/** Duck-typed EditSession that records full project snapshots while a project is open. */
const projectSheetAdapter = {
  get canUndo(): boolean {
    return transactions?.canUndo ?? false
  },
  get canRedo(): boolean {
    return transactions?.canRedo ?? false
  },
  get isGesturing(): boolean {
    return transactions?.isGesturing ?? false
  },
  execute(apply: (draft: DiagramDocument) => void): void {
    const manager = ensureProjectTransactions()
    const sheetId = activeSheetId()
    if (!manager) return
    // Concurrent command during a gesture: cancel first, then one new transaction.
    if (manager.isGesturing) {
      manager.cancel()
      rebindAfterProject()
    }
    const result = manager.transact('Edit', (proj) => {
      const sheet = documentById(proj, sheetId)
      if (!sheet) return { ok: false as const, message: 'The sheet is not in the project.' }
      apply(sheet)
      return proj
    })
    if (result.ok) {
      rebindAfterProject()
      const live = project.value
      const pinned = live ? documentById(live, sheetId) : null
      if (pinned) doc.value = pinned
    } else status.value = result.message
  },
  begin(label: string = 'Gesture', options?: { activeDocumentId: string; previewRestore: 'sheet-local' }): void {
    gestureLatch.reset()
    const manager = ensureProjectTransactions()
    if (!manager) return
    if (options?.previewRestore === 'sheet-local') {
      manager.begin(label, options)
      return
    }
    manager.begin(label)
  },
  preview(apply: (draft: DiagramDocument) => void): void {
    const manager = ensureProjectTransactions()
    const sheetId = activeSheetId()
    if (!manager || gestureLatch.isClosing) return
    recordGesturePreviewCall()
    const tPreview0 = performance.now()
    beginPreviewAttributionSample()
    manager.preview((proj) => {
      const sheet = documentById(proj, sheetId)
      if (sheet) apply(sheet)
    })
    const moved = getBlockPlacementPreviewMovedIds()
    if (moved && moved.size > 0) {
      publishBlockPlacementPresentationPreview(moved)
      recordPreviewAttributionPhase('preview.syncTotal', performance.now() - tPreview0)
      return
    }
    rebindAfterProject()
    recordPreviewAttributionPhase('preview.syncTotal', performance.now() - tPreview0)
  },
  commit(finalize?: (draft: DiagramDocument) => void): boolean {
    if (!transactions?.isGesturing) return false
    if (finalize) finalize(doc.value)
    const recorded = transactions.commit()
    rebindAfterProject()
    return recorded
  },
  cancel(): void {
    if (!transactions?.isGesturing) return
    transactions.cancel()
    rebindAfterProject()
  },
  undo(): void {
    const manager = transactions
    if (!manager) return
    if (manager.isGesturing) {
      manager.cancel()
      rebindAfterProject()
      return
    }
    if (manager.undo().ok) rebindAfterProject()
  },
  redo(): void {
    const manager = transactions
    if (!manager) return
    // D5b.4: redo refuses while gesturing — does not cancel and does not touch redo.
    if (manager.isGesturing) return
    if (manager.redo().ok) rebindAfterProject()
  },
  load(next: DiagramDocument): void {
    sheetSession.load(next)
  },
  historyCounts(): { past: number; future: number; gesturing: boolean } {
    const manager = transactions
    if (!manager) return { past: 0, future: 0, gesturing: false }
    return { past: manager.undoDepth, future: manager.redoDepth, gesturing: manager.isGesturing }
  },
}

function edits(): EditSession {
  if (project.value) return projectSheetAdapter as unknown as EditSession
  return sheetSession
}

function executeSheetTransaction(label: string, apply: (draft: DiagramDocument) => void): boolean {
  const manager = ensureProjectTransactions()
  const sheetId = activeSheetId()
  if (!project.value || !manager) {
    edits().execute(apply)
    return true
  }
  if (manager.isGesturing) {
    manager.cancel()
    rebindAfterProject()
  }
  const result = manager.transact(label, (proj) => {
    const sheet = documentById(proj, sheetId)
    if (!sheet) return { ok: false as const, message: 'The sheet is not in the project.' }
    apply(sheet)
    return proj
  })
  if (result.ok) {
    rebindAfterProject()
    const pinned = project.value ? documentById(project.value, sheetId) : null
    if (pinned) doc.value = pinned
    return true
  }
  status.value = result.message
  return false
}

function applyGeometryPlan(plan: GeometryPlan): boolean {
  if (plan.kind === 'noop') {
    if (plan.status) status.value = plan.status
    else if (plan.reason) status.value = plan.reason
    return false
  }
  const ok = executeSheetTransaction(plan.label, plan.apply)
  if (ok) {
    refreshHistory()
    status.value = plan.status
  }
  return ok
}

function nudgeMixedSelection(rawDx: number, rawDy: number): void {
  const refs = normalizeRefs(canonicalSelection.value)
  if (!selectionSupportsOperation(refs, 'nudge')) return
  applyGeometryPlan(
    planMixedNudge(doc.value, refs, rawDx, rawDy, activeSnapEnabled(), activeSnapSpacing()),
  )
}

function applyObjectOperationPlan(plan: OperationPlan): OperationApplyResult | null {
  if (plan.kind === 'noop') {
    if (plan.reason) status.value = plan.reason
    return null
  }
  const result: { value: OperationApplyResult | null } = { value: null }
  const ok = executeSheetTransaction(plan.label, (draft) => {
    result.value = plan.apply(draft)
  })
  const applied = result.value
  if (!ok || !applied) return null
  refreshHistory()
  status.value = applied.status
  universalSelection.setCanonical(applied.selectionRefs)
  selectedPort.value = null
  selectedSegment.value = null
  selectedGraphicVertexIndex.value = null
  preview.value = null
  return applied
}

function runUniversalLockUnlock(locked: boolean): void {
  const refs = normalizeRefs(canonicalSelection.value)
  if (refs.length === 0) return
  applyObjectOperationPlan(planLockUnlock(doc.value, refs, locked))
}

function presentationContext(): DiagramPresentationContext {
  return {
    doc: doc.value,
    project: project.value,
    selected: selected.value,
    tool: tool.value,
    resizing: resizing.value,
    uniformAspectResizeAnchorId: memberUniformResizeAnchorId.value,
    formalGroupSelectionId: activeGroup.value?.id ?? null,
    portDragActive: portDrag !== null,
    mathByBlock,
    formattedByBlock,
    plainByBlock,
    mathByLabel,
    formattedByLabel,
    plainByLabel,
    selectedPort: selectedPort.value,
    visiblePortMarksForBlock: visiblePortMarkIds,
    mixedKindSelectionActive: mixedKindSelectionActive.value,
  }
}

const scopedPresentationActive = ref(false)
const scopedFlowNodes = shallowRef<FlowNodeDescriptor[]>([])
const scopedWires = shallowRef<WirePresentation[]>([])
const scopedLabels = shallowRef<LabelPresentation[]>([])

const scopedPresentationBuckets: ScopedPresentationBuckets = {
  active: scopedPresentationActive,
  flowNodes: scopedFlowNodes,
  wires: scopedWires,
  labels: scopedLabels,
}

const flowNodesFull = computed(() => {
  recordFlowNodesComputedEval()
  if (!scopedPresentationActive.value) recordFlowNodesFullEvaluation()
  return buildAllFlowNodes(presentationContext())
})

const flowNodes = computed(() => {
  if (scopedPresentationActive.value) {
    recordScopedFlowNodesEvalBypass()
    return scopedFlowNodes.value
  }
  return flowNodesFull.value
})

/** Inputs to automatic arrowheads — forces wire marker recompute when metadata changes without geometry edits. */
const wireArrowRenderEpoch = computed(() => {
  const sheet = doc.value
  const dirs = sheet.ports.map((port) => `${port.id}:${resolvePortDirection(sheet, port.id)}`).join('\0')
  const overrides = sheet.segments.map((seg) => `${seg.id}:${seg.arrowheads ?? ''}`).join('\0')
  return `${diagramArrowheadDefault(sheet)}\0${dirs}\0${overrides}`
})

const wiresFull = computed(() => {
  recordWiresComputedEval()
  wireArrowRenderEpoch.value
  if (!scopedPresentationActive.value) recordWiresFullEvaluation()
  return buildAllWires(doc.value)
})

const wires = computed(() => (scopedPresentationActive.value ? scopedWires.value : wiresFull.value))

const diagnostics = computed(() => symbolDiagnostics(doc.value))
const updatePreview = ref<UpdatePreview | null>(null)
const project = ref<DiagramProject | null>(null)
const navigation = ref<HierarchyLocation | null>(null)
const canNavBack = ref(false)
const canNavForward = ref(false)
const crumbs = computed(() => (project.value && navigation.value ? breadcrumbs(project.value, navigation.value) : []))
const sheetTabs = ref<SheetTabState[]>([])
const activeSheetTabKey = computed(() =>
  project.value && navigation.value ? sheetTabKeyFromLocation(navigation.value) : null,
)
const sharedLabel = computed(() => (project.value && navigation.value ? sharedDefinitionLabel(project.value, navigation.value) : null))
const pathKey = computed(() => navigation.value?.steps.map((step) => step.blockId).join('/') ?? '')
const focusedComponent = computed(() => project.value?.components.find((item) => item.id === interfaceFocus.value) ?? null)
const componentUses = computed(() => (project.value && interfaceFocus.value ? instancesOf(project.value, interfaceFocus.value) : []))
const interfaceNotes = computed(() => (project.value && focusedComponent.value ? interfaceDiagnostics(project.value, focusedComponent.value.id) : []))
const symbolPins = computed(() => {
  const current = project.value
  const component = focusedComponent.value
  if (!current || !component?.symbolId) return []
  for (const document of current.documents) {
    const symbol = document.symbols.find((item) => item.id === component.symbolId)
    if (symbol) return symbol.ports
  }
  return []
})
const interfacePortIds = computed(() =>
  doc.value.ports.map((port) => `${port.id}:${port.name}:${port.interfacePortId ?? ''}:${port.symbolPortId ?? ''}`).join('|'),
)
const treeOpen = ref(true)
const benchPanelsOpen = ref(false)
watch(
  () => props.benchWorkspace,
  (bench) => {
    if (bench) benchPanelsOpen.value = false
  },
  { immediate: true },
)

watch(benchPanelsOpen, async () => {
  if (!props.benchWorkspace) return
  await nextTick()
  requestAnimationFrame(() => {
    fitToken.value += 1
  })
})
const expanded = ref<string[]>([])
const frame = ref<{ mode: 'fit' | 'set'; x: number; y: number; width: number; height: number; zoom: number; token: number } | null>(null)
const viewMemory = new Map<string, { viewport: { x: number; y: number; zoom: number }; selection: ObjectRef[] }>()
/** Pre–click selection preserved when opening a child diagram via double-click (clicks run before navigation). */
let hierarchyOpenSelectionSnapshot: ObjectRef[] | null = null
/** Suppress hierarchy open from node dblclick after modifier-driven mixed selection on openable blocks. */
let hierarchyNavSuppressUntil = 0

function modifierBlocksHierarchyNavigation(event: MouseEvent): boolean {
  return (
    event.shiftKey ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    mixedKindClickPending !== null ||
    mixedBodyDrag !== null
  )
}

function markHierarchyNavSuppressedAfterModifierGesture(event: PointerEvent | MouseEvent): void {
  if (event.shiftKey || event.altKey) hierarchyNavSuppressUntil = Date.now() + 500
}

/** Keep the broadest parent mixed selection when dblclick legs shrink selection before navigation. */
function preserveParentMixedHierarchySnapshot(): void {
  const current = normalizeRefs(canonicalSelection.value)
  const prev = hierarchyOpenSelectionSnapshot
  if (!prev?.length) {
    hierarchyOpenSelectionSnapshot = current
    return
  }
  if (current.length >= prev.length) hierarchyOpenSelectionSnapshot = current
}
const navPast: HierarchyLocation[] = []
const navFuture: HierarchyLocation[] = []
const rebindChoice = ref<Record<string, string>>({})

const activeSymbol = computed(() => {
  if (librarySymbolDraft.value) return librarySymbolDraft.value.symbol
  if (!editingSymbol.value) return null
  return doc.value.symbols.find((symbol) => symbol.id === editingSymbol.value) ?? null
})

const symbolEditorAssets = computed(() =>
  librarySymbolDraft.value ? librarySymbolDraft.value.assets : doc.value.assets,
)

const symbolInstances = computed(() => {
  const id = librarySymbolDraft.value?.symbol.id ?? editingSymbol.value
  if (!id) return 0
  return doc.value.blocks.filter((block) => block.symbolId && block.symbolId === id).length
})

const paletteLibraries = computed(() => [...builtins, userLibrary.value])

const symbolCategories = computed(() => {
  const names = new Map<string, string>()
  for (const library of paletteLibraries.value) {
    for (const category of library.categories) names.set(category.id, category.name)
  }
  if (!names.has('cat_user')) names.set('cat_user', 'Saved')
  return [...names.entries()].map(([id, name]) => ({ id, name }))
})

const blockPositions = computed(() => doc.value.blocks.map((block) => `${block.symbolId ?? block.id}:${block.x},${block.y}`).join('|'))

const pinKey = computed(() =>
  doc.value.ports
    .map((port) => {
      const at = portAnchor(doc.value, port.id)
      return `${port.id}:${port.side}:${at?.x ?? ''}:${at?.y ?? ''}`
    })
    .join('|'),
)

const anchors = computed(() =>
  doc.value.ports
    .map((port) => {
      const at = portAnchor(doc.value, port.id)
      return `${port.blockId}:${port.side}:${port.id}:${at?.x ?? ''},${at?.y ?? ''}`
    })
    .join('|'),
)

const bindings = computed(() =>
  doc.value.segments
    .map((segment) => {
      const start = segment.start.kind === 'port' ? segment.start.portId : segment.start.kind
      const end = segment.end.kind === 'port' ? segment.end.portId : segment.end.kind
      return `${segment.id}:${start}:${end}`
    })
    .join('|'),
)

/** Runtime MathJax SVG keyed by label id (A2-P3). Not part of the document. */
const mathByLabel = reactive(new Map<string, MathRenderResult>())
/** Runtime MathJax SVG keyed by block id (A2-P3a). */
const mathByBlock = reactive(new Map<string, MathRenderResult>())
const formattedByLabel = reactive(new Map<string, FormattedTextResult>())
const formattedByBlock = reactive(new Map<string, FormattedTextResult>())
const plainByLabel = reactive(new Map<string, FormattedTextResult>())
const plainByBlock = reactive(new Map<string, FormattedTextResult>())
const plainCaptionColorByBlock = reactive(new Map<string, string>())

function blockCaptionPayload(block: DiagramDocument['blocks'][number]): string {
  const text = typeof block.displayText === 'string' ? block.displayText : ''
  if (!text.trim() || block.showDisplayText === false) return ''
  const em = blockDisplayEm(block)
  const align = blockDisplayTextAlign(block)
  const textColor = typeof block.style?.text === 'string' ? block.style.text : ''
  return `${block.id}\n${em}\n${align}\n${textColor}\n${text}`
}

function labelCaptionPayload(label: DiagramDocument['labels'][number]): string {
  if (label.visible === false) return ''
  const text = labelText(doc.value, label)
  if (!text.trim()) return ''
  const em = labelDisplayEm(label)
  const align = labelDisplayTextAlign(label)
  return `${label.id}\n${em}\n${align}\n${text}`
}

function parseCaptionEntry(entry: string): { id: string; em: number; align: TextAlign; color: string; text: string } {
  const parts = entry.split('\n')
  const id = parts[0]!
  const em = Number(parts[1])
  const align = (parts[2] as TextAlign) ?? 'left'
  const color = parts[3] ?? ''
  const text = parts.slice(4).join('\n')
  return { id, em, align, color, text }
}
const mathPreview = ref<MathRenderResult | null>(null)
const blockMathPreview = ref<MathRenderResult | null>(null)
const formattedPreview = ref<FormattedTextResult | null>(null)
const blockFormattedPreview = ref<FormattedTextResult | null>(null)
const plainPreview = ref<FormattedTextResult | null>(null)
const blockPlainPreview = ref<FormattedTextResult | null>(null)

const labelsFull = computed(() => {
  recordLabelsComputedEval()
  if (!scopedPresentationActive.value) recordLabelsFullEvaluation()
  return buildAllLabels(presentationContext())
})

const labels = computed(() => (scopedPresentationActive.value ? scopedLabels.value : labelsFull.value))

watch(
  () =>
    doc.value.labels
      .map((label) => {
        const format = labelTextFormat(label)
        if (format !== 'latex' || label.visible === false) return ''
        return labelCaptionPayload(label)
      })
      .filter(Boolean)
      .join('\0'),
  (serialized) => {
    const live = new Set<string>()
    const items = serialized
      ? serialized.split('\0').map((entry) => parseCaptionEntry(entry))
      : []
    for (const item of items) {
      live.add(item.id)
      const existing = mathByLabel.get(item.id)
      if (existing && existing.source === item.text && existing.em === item.em) continue
      const token = beginMathRequest(item.id)
      void renderMath(item.text, { em: item.em, display: false })
        .then((result) => {
          if (!isMathRequestCurrent(item.id, token)) return
          mathByLabel.set(item.id, result)
        })
        .catch((err) => {
          if (!isMathRequestCurrent(item.id, token)) return
          mathByLabel.set(item.id, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            source: item.text,
            em: item.em,
          })
        })
    }
    for (const id of [...mathByLabel.keys()]) {
      if (live.has(id)) continue
      mathByLabel.delete(id)
      endMathConsumer(id)
    }
  },
  { immediate: true },
)

watch(
  () =>
    doc.value.labels
      .map((label) => {
        const format = labelTextFormat(label)
        if (format !== 'markdown' || label.visible === false) return ''
        return labelCaptionPayload(label)
      })
      .filter(Boolean)
      .join('\0'),
  (serialized) => {
    const live = new Set<string>()
    const items = serialized
      ? serialized.split('\0').map((entry) => parseCaptionEntry(entry))
      : []
    for (const item of items) {
      live.add(item.id)
      const existing = formattedByLabel.get(item.id)
      if (existing?.ok && existing.source === item.text && existing.em === item.em && existing.align === item.align)
        continue
      const token = beginMathRequest(`md:${item.id}`)
      void renderFormattedText(item.text, { em: item.em, align: item.align, idPrefix: `lbl${item.id}_` })
        .then((result) => {
          if (!isMathRequestCurrent(`md:${item.id}`, token)) return
          formattedByLabel.set(item.id, result)
        })
        .catch((err) => {
          if (!isMathRequestCurrent(`md:${item.id}`, token)) return
          formattedByLabel.set(item.id, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            source: item.text,
            em: item.em,
            warnings: [],
          })
        })
    }
    for (const id of [...formattedByLabel.keys()]) {
      if (live.has(id)) continue
      formattedByLabel.delete(id)
      endMathConsumer(`md:${id}`)
    }
  },
  { immediate: true },
)

watch(
  () =>
    doc.value.labels
      .map((label) => {
        const format = labelTextFormat(label)
        if (format !== 'plain' || label.visible === false) return ''
        if (typeof label.displayText !== 'string' || !label.displayText.trim()) return ''
        return labelCaptionPayload(label)
      })
      .filter(Boolean)
      .join('\0'),
  (serialized) => {
    const live = new Set<string>()
    const items = serialized ? serialized.split('\0').map((entry) => parseCaptionEntry(entry)) : []
    for (const item of items) {
      live.add(item.id)
      const existing = plainByLabel.get(item.id)
      if (existing?.ok && existing.source === item.text && existing.em === item.em && existing.align === item.align)
        continue
      const token = beginMathRequest(`pl:${item.id}`)
      void renderPlainDisplayText(item.text, { em: item.em, align: item.align, idPrefix: `lpl${item.id}_` })
        .then((result) => {
          if (!isMathRequestCurrent(`pl:${item.id}`, token)) return
          plainByLabel.set(item.id, result)
        })
        .catch((err) => {
          if (!isMathRequestCurrent(`pl:${item.id}`, token)) return
          plainByLabel.set(item.id, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            source: item.text,
            em: item.em,
            warnings: [],
          })
        })
    }
    for (const id of [...plainByLabel.keys()]) {
      if (live.has(id)) continue
      plainByLabel.delete(id)
      endMathConsumer(`pl:${id}`)
    }
  },
  { immediate: true },
)

watch(
  () =>
    doc.value.blocks
      .map((block) => {
        if (blockTextFormat(block) !== 'latex' || block.showDisplayText === false) return ''
        return blockCaptionPayload(block)
      })
      .filter(Boolean)
      .join('\0'),
  (serialized) => {
    const live = new Set<string>()
    const items = serialized
      ? serialized.split('\0').map((entry) => parseCaptionEntry(entry))
      : []
    for (const item of items) {
      live.add(item.id)
      const existing = mathByBlock.get(item.id)
      if (existing && existing.source === item.text && existing.em === item.em) continue
      const token = beginMathRequest(`block:${item.id}`)
      void renderMath(item.text, { em: item.em, display: false })
        .then((result) => {
          if (!isMathRequestCurrent(`block:${item.id}`, token)) return
          mathByBlock.set(item.id, result)
        })
        .catch((err) => {
          if (!isMathRequestCurrent(`block:${item.id}`, token)) return
          mathByBlock.set(item.id, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            source: item.text,
            em: item.em,
          })
        })
    }
    for (const id of [...mathByBlock.keys()]) {
      if (live.has(id)) continue
      mathByBlock.delete(id)
      endMathConsumer(`block:${id}`)
    }
  },
  { immediate: true },
)

watch(
  () =>
    doc.value.blocks
      .map((block) => {
        if (blockTextFormat(block) !== 'markdown' || block.showDisplayText === false) return ''
        return blockCaptionPayload(block)
      })
      .filter(Boolean)
      .join('\0'),
  (serialized) => {
    const live = new Set<string>()
    const items = serialized ? serialized.split('\0').map((entry) => parseCaptionEntry(entry)) : []
    for (const item of items) {
      live.add(item.id)
      const existing = formattedByBlock.get(item.id)
      if (existing?.ok && existing.source === item.text && existing.em === item.em && existing.align === item.align)
        continue
      const token = beginMathRequest(`md:block:${item.id}`)
      void renderFormattedText(item.text, { em: item.em, align: item.align, idPrefix: `blk${item.id}_` })
        .then((result) => {
          if (!isMathRequestCurrent(`md:block:${item.id}`, token)) return
          formattedByBlock.set(item.id, result)
        })
        .catch((err) => {
          if (!isMathRequestCurrent(`md:block:${item.id}`, token)) return
          formattedByBlock.set(item.id, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            source: item.text,
            em: item.em,
            warnings: [],
          })
        })
    }
    for (const id of [...formattedByBlock.keys()]) {
      if (live.has(id)) continue
      formattedByBlock.delete(id)
      endMathConsumer(`md:block:${id}`)
    }
  },
  { immediate: true },
)

watch(
  () =>
    doc.value.blocks
      .map((block) => {
        if (blockTextFormat(block) !== 'plain' || block.showDisplayText === false) return ''
        return blockCaptionPayload(block)
      })
      .filter(Boolean)
      .join('\0'),
  (serialized) => {
    const live = new Set<string>()
    const items = serialized ? serialized.split('\0').map((entry) => parseCaptionEntry(entry)) : []
    for (const item of items) {
      live.add(item.id)
      const existing = plainByBlock.get(item.id)
      const color = item.color.length > 0 ? item.color : undefined
      if (
        existing?.ok &&
        existing.source === item.text &&
        existing.em === item.em &&
        existing.align === item.align &&
        plainCaptionColorByBlock.get(item.id) === item.color
      )
        continue
      plainCaptionColorByBlock.set(item.id, item.color)
      const token = beginMathRequest(`pl:block:${item.id}`)
      void renderPlainDisplayText(item.text, { em: item.em, align: item.align, color, idPrefix: `bpl${item.id}_` })
        .then((result) => {
          if (!isMathRequestCurrent(`pl:block:${item.id}`, token)) return
          plainByBlock.set(item.id, result)
        })
        .catch((err) => {
          if (!isMathRequestCurrent(`pl:block:${item.id}`, token)) return
          plainByBlock.set(item.id, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            source: item.text,
            em: item.em,
            warnings: [],
          })
        })
    }
    for (const id of [...plainByBlock.keys()]) {
      if (live.has(id)) continue
      plainByBlock.delete(id)
      plainCaptionColorByBlock.delete(id)
      endMathConsumer(`pl:block:${id}`)
    }
  },
  { immediate: true },
)

const wirePreview = computed(() => {
  const draft = wireDraft.value
  if (!draft) return null
  const last = draft.points[draft.points.length - 1]
  const tail = [...draft.points, ...orthogonalTo(last, wireHover.value, draft.elbow).slice(1)]
  const draftStart = draft.start
  if (draftStart.kind === 'end') {
    const segment = doc.value.segments.find((item) => item.id === draftStart.segmentId)
    if (segment && segment.points.length >= 2) return [...segment.points, ...tail.slice(1)]
  }
  return tail
})

const wireContinuationHover = computed((): Extract<SnapHit, { kind: 'end' }> | null => {
  if (tool.value !== 'wire' || wireDraft.value) return null
  const hit = snapTarget(doc.value, wireHover.value)
  if (hit.kind !== 'end' || !isFreeEndContinuationStart(doc.value, hit)) return null
  return hit
})

function wireContinuationReady(segmentId: string, which: 'start' | 'end'): boolean {
  const target = wireContinuationHover.value
  return target?.segmentId === segmentId && target.which === which
}

const selectedNet = computed(() => {
  const segment = doc.value.segments.find((item) => item.id === selectedSegment.value)
  return segment ? doc.value.nets.find((net) => net.id === segment.netId) ?? null : null
})

const selectedWireSegment = computed(() =>
  selectedSegment.value ? doc.value.segments.find((item) => item.id === selectedSegment.value) ?? null : null,
)

const diagramArrowDefault = computed((): ArrowheadDiagramDefault => diagramArrowheadDefault(doc.value))
const diagramPortMarkerMode = computed((): PortMarkerVisibility => diagramPortMarkerVisibility(doc.value))
const wiringPortReveal = computed(
  () => tool.value === 'wire' || tool.value === 'port' || portDragPortId.value !== null || wireDraft.value !== null,
)
const wireSnapPortId = computed((): string | null => {
  if (!wiringPortReveal.value) return null
  const hit = snapTarget(doc.value, wireHover.value)
  return hit.kind === 'port' ? hit.portId : null
})

function visiblePortMarkIds(blockId: string): string[] | undefined {
  const mode = diagramPortMarkerMode.value
  if (mode === 'always') return undefined
  const blockSelected = selected.value.has(blockId)
  const modeCtx = {
    mode,
    blockSelected,
    selectedPortId: selectedPort.value,
    hoveredPortId: hoveredPortId.value,
    wiringReveal: wiringPortReveal.value,
    snapPortId: wireSnapPortId.value,
    draggedPortId: portDragPortId.value,
  }
  const ids: string[] = []
  for (const port of doc.value.ports) {
    if (port.blockId !== blockId) continue
    if (shouldShowPortMarker({ ...modeCtx, portId: port.id })) ids.push(port.id)
  }
  return ids
}

const selectedSegmentArrowOverride = computed((): ArrowheadSegmentOverride => {
  const segment = selectedWireSegment.value
  return segment?.arrowheads ?? 'inherit'
})

const selectedSegmentEffectiveArrowMode = computed(() => {
  const segment = selectedWireSegment.value
  return segment ? effectiveArrowheadMode(doc.value, segment) : 'none'
})

/** Labels anchored on one segment (P1 visibility is per segment, not per named net). */
function labelsForSegment(segmentId: string) {
  return doc.value.labels.filter((label) => label.anchor.kind === 'segment' && label.anchor.segmentId === segmentId)
}

/** Read-only summary when a wire is selected (D5c.4). */
const wireInspectorSummary = computed(() => {
  const net = selectedNet.value
  if (!net) return ''
  const segmentId = selectedSegment.value ?? selectedWireSegment.value?.id
  const onNet = doc.value.segments.filter((item) => item.netId === net.id)
  const group = segmentId
    ? connectedSegmentGroups(onNet).find((g) => g.some((item) => item.id === segmentId)) ?? onNet
    : onNet
  const groupIds = new Set(group.map((item) => item.id))
  const ports = new Set<string>()
  for (const segment of group) {
    if (segment.start.kind === 'port') ports.add(segment.start.portId)
    if (segment.end.kind === 'port') ports.add(segment.end.portId)
  }
  const labels = doc.value.labels.filter((label) => label.anchor.kind === 'segment' && groupIds.has(label.anchor.segmentId))
  const base = `${group.length} segment${group.length === 1 ? '' : 's'}, ${ports.size} port${ports.size === 1 ? '' : 's'}, ${labels.length} label${labels.length === 1 ? '' : 's'}`
  if (diagramArrowheadDefault(doc.value) !== 'automatic') return base
  const arrow = automaticNetStatus(doc.value, net.id, segmentId ?? undefined)
  return `${base}. ${arrow.detail}`
})

/** Name labels on the selected segment (P5b: at most one expected). */
function nameLabelsForSegment(segmentId: string) {
  return labelsForSegment(segmentId).filter((label) => isNameLabel(label))
}

/** True when the selected segment already has a name label (visible or hidden). */
const selectedSegmentHasNameLabel = computed(() => {
  const segmentId = selectedSegment.value
  if (!segmentId) return false
  return nameLabelsForSegment(segmentId).length > 0
})

/** Primary name label on the selected segment (P5b: typically one). */
const selectedNameLabel = computed(() => {
  const segmentId = selectedSegment.value
  if (!segmentId) return null
  return nameLabelsForSegment(segmentId)[0] ?? null
})

/** A2-P2: custom display override present on the selected name label. */
const selectedLabelUsesCustomDisplay = computed(() => {
  const label = selectedNameLabel.value
  return Boolean(label && typeof label.displayText === 'string' && label.displayText.trim().length > 0)
})

const selectedLabelDisplayText = computed(() => {
  const label = selectedNameLabel.value
  if (!label || typeof label.displayText !== 'string') return ''
  return label.displayText
})

/** A2-P3: Plain Text vs LaTeX for the selected custom display label. */
const selectedLabelTextFormat = computed((): LabelTextFormat => {
  const label = selectedNameLabel.value
  return label ? labelTextFormat(label) : 'plain'
})

const selectedLabelDisplayAlign = computed((): TextAlign => {
  const label = selectedNameLabel.value
  return label ? labelDisplayTextAlign(label) : 'left'
})

const selectedLabelDisplayEm = computed(() => {
  const label = selectedNameLabel.value
  return label ? labelDisplayEm(label) : LABEL_DISPLAY_DEFAULT_EM
})

watch(
  () => {
    const label = selectedNameLabel.value
    if (!label || !selectedLabelUsesCustomDisplay.value) return ''
    if (labelTextFormat(label) !== 'latex') return ''
    const em = labelDisplayEm(label)
    const align = labelDisplayTextAlign(label)
    const text = typeof label.displayText === 'string' ? label.displayText : ''
    return `${em}\n${align}\n${text}`
  },
  (serialized) => {
    if (!serialized) {
      mathPreview.value = null
      endMathConsumer('__preview__')
      return
    }
    const first = serialized.indexOf('\n')
    const second = serialized.indexOf('\n', first + 1)
    const em = Number(serialized.slice(0, first))
    const text = serialized.slice(second + 1)
    const existing = mathPreview.value
    if (existing && existing.source === text && existing.em === em) return
    const token = beginMathRequest('__preview__')
    void renderMath(text, { em, display: false })
      .then((result) => {
        if (!isMathRequestCurrent('__preview__', token)) return
        mathPreview.value = result
      })
      .catch((err) => {
        if (!isMathRequestCurrent('__preview__', token)) return
        mathPreview.value = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          source: text,
          em,
        }
      })
  },
  { immediate: true },
)

watch(
  () => {
    const label = selectedNameLabel.value
    if (!label || !selectedLabelUsesCustomDisplay.value) return ''
    if (labelTextFormat(label) !== 'markdown') return ''
    const em = labelDisplayEm(label)
    const align = labelDisplayTextAlign(label)
    const text = typeof label.displayText === 'string' ? label.displayText : ''
    if (!text.trim()) return ''
    return `${em}\n${align}\n${text}`
  },
  (serialized) => {
    if (!serialized) {
      formattedPreview.value = null
      endMathConsumer('__fmt-preview__')
      return
    }
    const first = serialized.indexOf('\n')
    const second = serialized.indexOf('\n', first + 1)
    const em = Number(serialized.slice(0, first))
    const align = serialized.slice(first + 1, second) as TextAlign
    const text = serialized.slice(second + 1)
    const existing = formattedPreview.value
    if (existing?.ok && existing.source === text && existing.em === em && existing.align === align) return
    const token = beginMathRequest('__fmt-preview__')
    void renderFormattedText(text, { em, align, idPrefix: 'prev_' })
      .then((result) => {
        if (!isMathRequestCurrent('__fmt-preview__', token)) return
        formattedPreview.value = result
      })
      .catch((err) => {
        if (!isMathRequestCurrent('__fmt-preview__', token)) return
        formattedPreview.value = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          source: text,
          em,
          warnings: [],
        }
      })
  },
  { immediate: true },
)

watch(
  () => {
    const label = selectedNameLabel.value
    if (!label || !selectedLabelUsesCustomDisplay.value) return ''
    if (labelTextFormat(label) !== 'plain') return ''
    const em = labelDisplayEm(label)
    const align = labelDisplayTextAlign(label)
    const text = typeof label.displayText === 'string' ? label.displayText : ''
    if (!text.trim()) return ''
    return `${em}\n${align}\n${text}`
  },
  (serialized) => {
    if (!serialized) {
      plainPreview.value = null
      endMathConsumer('__plain-preview__')
      return
    }
    const first = serialized.indexOf('\n')
    const second = serialized.indexOf('\n', first + 1)
    const em = Number(serialized.slice(0, first))
    const align = serialized.slice(first + 1, second) as TextAlign
    const text = serialized.slice(second + 1)
    const existing = plainPreview.value
    if (existing?.ok && existing.source === text && existing.em === em && existing.align === align) return
    const token = beginMathRequest('__plain-preview__')
    void renderPlainDisplayText(text, { em, align, idPrefix: 'lprev_' })
      .then((result) => {
        if (!isMathRequestCurrent('__plain-preview__', token)) return
        plainPreview.value = result
      })
      .catch((err) => {
        if (!isMathRequestCurrent('__plain-preview__', token)) return
        plainPreview.value = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          source: text,
          em,
          warnings: [],
        }
      })
  },
  { immediate: true },
)

/** True when the selected segment has no name labels or at least one drawn label (P1 / P5b). */
const selectedSegmentLabelsVisible = computed(() => {
  const segmentId = selectedSegment.value
  if (!segmentId) return true
  const labels = nameLabelsForSegment(segmentId)
  if (labels.length === 0) return true
  return labels.some((label) => label.visible !== false)
})

/** Legacy / accidental duplicate display names on this sheet (D5c.5). */
const selectedNameCollision = computed(() => {
  const net = selectedNet.value
  if (!net) return null
  const ids = netsNamed(doc.value, net.name)
  if (ids.length <= 1) return null
  return { name: net.name, count: ids.length, netIds: ids }
})

const sheetNameCollisions = computed(() => nameCollisions(doc.value))

/** Skip line generation when the grid is hidden; pitch from gridSpacing (P4b). */
const gridLines = computed(() => {
  if (!prefs.value.gridVisible) return []
  const step = normalizeSpacing(prefs.value.gridSpacing)
  const lines: number[] = []
  for (let value = 0; value <= 1600; value += step) lines.push(value)
  return lines
})

const oneBlock = computed(() => {
  if (mixedKindSelectionActive.value) return null
  return selected.value.size === 1 ? doc.value.blocks.find((block) => selected.value.has(block.id)) ?? null : null
})

/** Sheet-local appearance preview mutates the live project in place; bump to refresh stage paint (D6). */
const appearanceLivePaintToken = ref(0)
/** Ephemeral opacity while inspector sliders drag (key: `${kind}:${id}`). */
const appearanceLiveOpacityByKey = ref(new Map<string, number>())

function liveOpacityKey(kind: import('./appearance/appearanceGesture').AppearanceLiveOpacityTarget['kind'], id: string): string {
  return `${kind}:${id}`
}

function syncAppearancePreviewToStage(): void {
  appearanceLivePaintToken.value += 1
  const live = project.value
  if (!live) return
  const sheet = documentById(live, activeSheetId())
  if (sheet) doc.value = sheet
}

function setLiveOpacityPreview(
  target: import('./appearance/appearanceGesture').AppearanceLiveOpacityTarget,
  opacity: number | null,
): void {
  const key = liveOpacityKey(target.kind, target.id)
  const next = new Map(appearanceLiveOpacityByKey.value)
  if (opacity === null) next.delete(key)
  else next.set(key, opacity)
  appearanceLiveOpacityByKey.value = next
  syncAppearancePreviewToStage()
}

function clearAppearanceLiveOpacityPreviews(): void {
  if (appearanceLiveOpacityByKey.value.size === 0) return
  appearanceLiveOpacityByKey.value = new Map()
  syncAppearancePreviewToStage()
}

function effectiveGraphicPathLinePaint(path: import('../core/document').GraphicPath): LinePaint {
  let paint = linePaintFromGraphicPath(path)
  const strokeLive = appearanceLiveOpacityByKey.value.get(liveOpacityKey('path-stroke', path.id))
  const fillLive = appearanceLiveOpacityByKey.value.get(liveOpacityKey('path-fill', path.id))
  if (strokeLive !== undefined) {
    paint = { ...paint, strokeOpacity: strokeLive, hideStroke: strokeLive <= 0 }
  }
  if (fillLive !== undefined && path.closed && !graphicPathFillDisabled(path.style)) {
    let fill = paint.fill
    if (fill === 'none' || fill.length === 0) {
      const fillState = graphicPathFillState(path.style, true)
      fill = fillState.fill !== 'none' ? fillState.fill : DEFAULT_GRAPHIC_PATH_FILL_COLOUR
    }
    paint = { ...paint, fill, fillOpacity: fillLive }
  }
  return paint
}

const graphicPathLinePresentation = computed(() => {
  void appearanceLivePaintToken.value
  void appearanceLiveOpacityByKey.value
  const out = new Map<string, ReturnType<typeof linePaintPresentation>>()
  for (const path of doc.value.graphicPaths) {
    out.set(path.id, linePaintPresentation(effectiveGraphicPathLinePaint(path)))
  }
  return out
})

const graphicPathMarkerPresentation = computed(() => {
  void appearanceLivePaintToken.value
  void appearanceLiveOpacityByKey.value
  return buildGraphicPathMarkerPlan(doc.value.graphicPaths, effectiveGraphicPathLinePaint, 'dl')
})


const flowNodesForStage = computed(() => {
  let nodes = flowNodes.value
  void canonicalSelection.value
  void appearanceLivePaintToken.value
  const liveMap = appearanceLiveOpacityByKey.value
  const suppressBlockHandles = mixedKindSelectionActive.value
  let touched = false
  const next = nodes.map((node) => {
    const fillLive = liveMap.get(liveOpacityKey('block-fill', node.id))
    const strokeLive = liveMap.get(liveOpacityKey('block-stroke', node.id))
    const handles = suppressBlockHandles ? false : node.data.handles
    if (
      fillLive === undefined &&
      strokeLive === undefined &&
      handles === node.data.handles
    ) {
      return node
    }
    touched = true
    const appearance =
      fillLive !== undefined || strokeLive !== undefined
        ? overlayBlockLiveOpacityPreview(node.data.appearance, fillLive, strokeLive)
        : node.data.appearance
    return { ...node, data: { ...node.data, appearance, handles } }
  })
  return touched ? next : nodes
})

const strokeInkPresentationById = computed(() => {
  void appearanceLivePaintToken.value
  void appearanceLiveOpacityByKey.value
  const out = new Map<string, NonNullable<ReturnType<typeof inkPaintFromStroke>>>()
  for (const stroke of doc.value.strokes) {
    let paint = inkPaintFromStroke(stroke)
    if (!paint) continue
    const live = appearanceLiveOpacityByKey.value.get(liveOpacityKey('stroke', stroke.id))
    if (live !== undefined) {
      const baseColor =
        typeof stroke.color === 'string' && stroke.color.length > 0 ? stroke.color : '#2c3a4a'
      paint =
        live < 1
          ? { d: paint.d, fill: baseColor, fillOpacity: live }
          : { d: paint.d, fill: baseColor, fillOpacity: undefined }
    }
    out.set(stroke.id, paint)
  }
  return out
})

const activeGroup = computed(() => groupMatchingSelection(doc.value, selected.value))

const canUngroupSelection = computed(
  () =>
    activeGroup.value != null ||
    groupsWhollyContainedInSelection(doc.value, selected.value).length > 0,
)

/** Shared eligibility for Duplicate (toolbar, keyboard, context menu). */
const canDuplicateSelection = computed(() => {
  const refs = canonicalSelection.value
  return selectionSupportsOperation(refs, 'duplicate') && refs.length > 0
})

const hasGraphicPathSelection = computed(() => selectedGraphicPathIds.value.size > 0)
const hasStrokeSelection = computed(() => selectedStrokeIds.value.size > 0)

const mixedKindSelectionActive = computed(() => isMixedKindSelection(canonicalSelection.value))

const mixedSelectionInspector = computed(() => {
  if (!mixedKindSelectionActive.value) return null
  const refs = canonicalSelection.value
  return {
    total: refs.length,
    blocks: idsOfKind(refs, 'block').length,
    paths: idsOfKind(refs, 'graphicPath').length,
    strokes: idsOfKind(refs, 'stroke').length,
  }
})

const canonicalSelectionToolbarStatus = computed(() => {
  const refs = canonicalSelection.value
  if (refs.length === 0) return null
  const blocks = idsOfKind(refs, 'block').length
  const paths = idsOfKind(refs, 'graphicPath').length
  const strokes = idsOfKind(refs, 'stroke').length
  const kindCount = [blocks, paths, strokes].filter((n) => n > 0).length
  const title =
    kindCount > 1 ? `${blocks} blocks · ${paths} paths · ${strokes} strokes` : undefined
  return { count: refs.length, title }
})

function graphicPathCoveredByEditUi(pathId: string): boolean {
  const ui = graphicPathEditUi.value
  if (!ui) return false
  return ui.multi ? ui.pathIds.includes(pathId) : ui.pathId === pathId
}

function strokeCoveredByEditUi(strokeId: string): boolean {
  const ui = strokeEditUi.value
  if (!ui) return false
  return ui.strokeIds.includes(strokeId)
}

const graphicPathSelectionChrome = computed(() => {
  if (tool.value !== 'select' || selectedGraphicPathIds.value.size === 0) return []
  const { min } = graphicPathHandleWorld.value
  const out: Array<{ id: string; bounds: ReturnType<typeof interactionBoundsBox>; locked: boolean }> = []
  for (const id of selectedGraphicPathIds.value) {
    if (graphicPathCoveredByEditUi(id)) continue
    const path = doc.value.graphicPaths.find((item) => item.id === id)
    if (!path) continue
    out.push({ id, bounds: interactionBoundsBox(path, min), locked: path.locked === true })
  }
  return out
})

const strokeSelectionChrome = computed(() => {
  if (tool.value !== 'select' || selectedStrokeIds.value.size === 0) return []
  const { min } = graphicPathHandleWorld.value
  const out: Array<{ id: string; bounds: ReturnType<typeof strokeInteractionBounds>; locked: boolean }> = []
  for (const id of selectedStrokeIds.value) {
    if (strokeCoveredByEditUi(id)) continue
    const stroke = doc.value.strokes.find((item) => item.id === id)
    if (!stroke) continue
    out.push({
      id,
      bounds: strokeInteractionBounds(stroke, min),
      locked: stroke.locked === true,
    })
  }
  return out
})

function canonicalClickInput(
  ref: ObjectRef,
  event: MouseEvent | PointerEvent,
  locked: boolean,
): Parameters<typeof applyCanonicalObjectClick>[0] {
  return {
    owner: universalSelection,
    ref,
    shift: event.shiftKey || event.getModifierState('Shift'),
    alt: explicitLockedSelectionRequested(event.altKey),
    locked,
    expandBlockReplaceIds: (blockId) => {
      const group = primaryGroupForBlock(doc.value, blockId)
      return group ? group.blockIds : [blockId]
    },
    expandBlockShiftIds: (blockIds) => expandSelectionToCompleteGroups(doc.value, blockIds),
  }
}

/** Shift+click on path/stroke: use canonical merge when selection is mixed or the clicked kind is new. */
function shiftPointerUsesCanonicalKindMerge(ref: ObjectRef): boolean {
  const refs = canonicalSelection.value
  if (refs.length === 0) return false
  const kinds = new Set(refs.map((item) => item.kind))
  if (kinds.size > 1) return true
  return !kinds.has(ref.kind)
}

const graphicPathInspector = computed(() => {
  if (mixedKindSelectionActive.value || selected.value.size > 0 || selectedGraphicPathIds.value.size === 0) return null
  const paths = [...selectedGraphicPathIds.value]
    .map((id) => doc.value.graphicPaths.find((item) => item.id === id))
    .filter((path): path is NonNullable<typeof path> => Boolean(path))
  if (paths.length === 0) return null
  const first = paths[0]!
  let kind = 'Polyline'
  if (paths.length === 1) {
    if (first.closed) kind = 'Polygon'
    else if (first.points.length === 2) kind = 'Line'
    else kind = 'Polyline'
  }
  return {
    count: paths.length,
    kind,
    vertexCount: paths.length === 1 ? first.points.length : null as number | null,
  }
})

const graphicPathLockMixed = computed(() => {
  const paths = [...selectedGraphicPathIds.value]
    .map((id) => doc.value.graphicPaths.find((item) => item.id === id))
    .filter((path): path is NonNullable<typeof path> => Boolean(path))
  if (paths.length === 0) return { checked: false, indeterminate: false, disabled: true }
  const lockedCount = paths.filter((path) => path.locked === true).length
  return {
    checked: lockedCount === paths.length,
    indeterminate: lockedCount > 0 && lockedCount < paths.length,
    disabled: false,
  }
})

const strokeLockMixed = computed(() => {
  const strokes = [...selectedStrokeIds.value]
    .map((id) => doc.value.strokes.find((item) => item.id === id))
    .filter((stroke): stroke is NonNullable<typeof stroke> => Boolean(stroke))
  if (strokes.length === 0) return { checked: false, indeterminate: false, disabled: true }
  const lockedCount = strokes.filter((stroke) => stroke.locked === true).length
  return {
    checked: lockedCount === strokes.length,
    indeterminate: lockedCount > 0 && lockedCount < strokes.length,
    disabled: false,
  }
})

const strokeInspector = computed(() => {
  if (mixedKindSelectionActive.value || selected.value.size > 0 || hasGraphicPathSelection.value) return null
  if (selectedStrokeIds.value.size === 0) return null
  const strokes = [...selectedStrokeIds.value]
    .map((id) => doc.value.strokes.find((item) => item.id === id))
    .filter((stroke): stroke is NonNullable<typeof stroke> => Boolean(stroke))
  if (strokes.length === 0) return null
  const first = strokes[0]!
  return {
    count: strokes.length,
    sampleCount: strokes.length === 1 ? first.points.length : null as number | null,
    brushSize: strokes.length === 1 ? first.size : null as number | null,
  }
})

const appearanceGraphicPathSelection = computed(() => {
  if (selected.value.size > 0 || selectedGraphicPathIds.value.size < 1) return null
  const paths = [...selectedGraphicPathIds.value]
    .map((id) => doc.value.graphicPaths.find((item) => item.id === id))
    .filter((path): path is import('../core/document').GraphicPath => Boolean(path))
  return paths.length > 0 ? paths : null
})

const pathStrokeLivePreviewTargets = computed(() => {
  const sel = appearanceGraphicPathSelection.value
  if (!sel) return []
  return sel.map((path) => ({ kind: 'path-stroke' as const, id: path.id }))
})

const pathFillLivePreviewTargets = computed(() => {
  const sel = appearanceGraphicPathSelection.value
  if (!sel) return []
  return sel
    .filter((path) => path.closed && !graphicPathFillDisabled(path.style))
    .map((path) => ({ kind: 'path-fill' as const, id: path.id }))
})

const appearanceStrokeSelection = computed(() => {
  if (selected.value.size > 0 || hasGraphicPathSelection.value) return null
  if (selectedStrokeIds.value.size < 1) return null
  const strokes = [...selectedStrokeIds.value]
    .map((id) => doc.value.strokes.find((item) => item.id === id))
    .filter((stroke): stroke is import('../core/document').Stroke => Boolean(stroke))
  return strokes.length > 0 ? strokes : null
})

const strokeLivePreviewTargets = computed(() => {
  const sel = appearanceStrokeSelection.value
  if (!sel) return []
  return sel.map((stroke) => ({ kind: 'stroke' as const, id: stroke.id }))
})

function commitAppearanceGesture(): boolean {
  // Inspector appearance commits must not be blocked by unrelated sheet gestures
  // (e.g. graphic-path draw tool state). Physical drags cancel via cancelAppearanceGesture.
  const recorded = commitDocumentGesture()
  gestureLatch.reset()
  return recorded
}

function cancelAppearanceGesture(): boolean {
  if (hasPhysicalDocumentGesture()) return false
  if (!edits().isGesturing) return false
  cancelActiveDocumentGesture()
  gestureLatch.reset()
  return true
}

const appearanceGestureHost: AppearanceGestureHost = {
  isGesturing: () => edits().isGesturing,
  beginSheetLocal: (label) => beginSheetLocalDocumentGesture(label),
  preview: (apply) => {
    edits().preview(apply)
    syncAppearancePreviewToStage()
    void nextTick(syncAppearancePreviewToStage)
  },
  commitGesture: () => commitAppearanceGesture(),
  cancelGesture: () => cancelAppearanceGesture(),
  transact: (label, apply, message) => {
    executeSheetTransaction(label, apply)
    refreshHistory()
    status.value = message
  },
  setLiveOpacityPreview,
  clearLiveOpacityPreviews: clearAppearanceLiveOpacityPreviews,
}

const pathAppearanceGestures = {
  strokeColour: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
  strokeOpacity: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
  strokeWidth: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
  fillColour: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
  fillOpacity: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
  markerStartSize: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
  markerEndSize: createAppearanceContinuousGesture(appearanceGestureHost, 'Path appearance'),
}

const strokeAppearanceGestures = {
  colour: createAppearanceContinuousGesture(appearanceGestureHost, 'Stroke appearance'),
  opacity: createAppearanceContinuousGesture(appearanceGestureHost, 'Stroke appearance'),
  brush: createAppearanceContinuousGesture(appearanceGestureHost, 'Stroke appearance'),
}

const appearanceBlockSelection = computed(() => {
  if (selected.value.size < 1) return null
  if (hasGraphicPathSelection.value || selectedStrokeIds.value.size > 0) return null
  const blocks = [...selected.value]
    .map((id) => doc.value.blocks.find((item) => item.id === id))
    .filter((block): block is import('../core/document').Block => Boolean(block))
  return blocks.length > 0 ? blocks : null
})

const blockFillLivePreviewTargets = computed(() => {
  const sel = appearanceBlockSelection.value
  if (!sel) return []
  return sel
    .filter((block) => block.style?.fillTransparent !== true)
    .map((block) => ({ kind: 'block-fill' as const, id: block.id }))
})

const blockStrokeLivePreviewTargets = computed(() => {
  const sel = appearanceBlockSelection.value
  if (!sel) return []
  return sel.map((block) => ({ kind: 'block-stroke' as const, id: block.id }))
})

const blockAppearanceGestures = {
  fillColour: createAppearanceContinuousGesture(appearanceGestureHost, 'Block appearance'),
  fillOpacity: createAppearanceContinuousGesture(appearanceGestureHost, 'Block appearance'),
  strokeColour: createAppearanceContinuousGesture(appearanceGestureHost, 'Block appearance'),
  strokeOpacity: createAppearanceContinuousGesture(appearanceGestureHost, 'Block appearance'),
  strokeWidth: createAppearanceContinuousGesture(appearanceGestureHost, 'Block appearance'),
}

function graphicPathAppearanceApply(pathIds: readonly string[]) {
  return {
    applyStrokeColour: (draft: DiagramDocument, colour: string) =>
      applyGraphicPathLineStrokeColour(draft, pathIds, colour),
    applyStrokeOpacity: (draft: DiagramDocument, opacity: number) =>
      applyGraphicPathLineStrokeOpacity(draft, pathIds, opacity),
    applyStrokeWidth: (draft: DiagramDocument, width: number) =>
      applyGraphicPathLineStrokeWidth(draft, pathIds, width),
    applyStrokePattern: (draft: DiagramDocument, pattern: StrokePattern) =>
      applyGraphicPathLineStrokePattern(draft, pathIds, pattern),
    applyFillColour: (draft: DiagramDocument, colour: string) =>
      applyGraphicPathFillColour(draft, pathIds, colour),
    applyFillTransparent: (draft: DiagramDocument, noFill: boolean) =>
      applyGraphicPathFillNoFill(draft, pathIds, noFill),
    applyFillOpacity: (draft: DiagramDocument, opacity: number) =>
      applyGraphicPathFillOpacity(draft, pathIds, opacity),
    applyMarkerStart: (draft: DiagramDocument, patch: import('../core/document').PathMarkerInstance | null) => {
      applyGraphicPathMarkerEndpoint(draft, pathIds, 'start', patch)
    },
    applyMarkerEnd: (draft: DiagramDocument, patch: import('../core/document').PathMarkerInstance | null) => {
      applyGraphicPathMarkerEndpoint(draft, pathIds, 'end', patch)
    },
    applyMarkerStartShape: (draft: DiagramDocument, shape: import('../core/document').PathMarkerShapeId | 'none') => {
      applyGraphicPathMarkerShape(draft, pathIds, 'start', shape)
    },
    applyMarkerEndShape: (draft: DiagramDocument, shape: import('../core/document').PathMarkerShapeId | 'none') => {
      applyGraphicPathMarkerShape(draft, pathIds, 'end', shape)
    },
    applyMarkerStartSize: (draft: DiagramDocument, size: number) => {
      applyGraphicPathMarkerSize(draft, pathIds, 'start', size)
    },
    applyMarkerEndSize: (draft: DiagramDocument, size: number) => {
      applyGraphicPathMarkerSize(draft, pathIds, 'end', size)
    },
    applyMarkerStartSizeMode: (draft: DiagramDocument, mode: import('../core/document').PathMarkerSizeMode) => {
      applyGraphicPathMarkerSizeMode(draft, pathIds, 'start', mode)
    },
    applyMarkerEndSizeMode: (draft: DiagramDocument, mode: import('../core/document').PathMarkerSizeMode) => {
      applyGraphicPathMarkerSizeMode(draft, pathIds, 'end', mode)
    },
  }
}

function resetGraphicPathAppearance(): void {
  const sel = appearanceGraphicPathSelection.value
  if (!sel || sel.length !== 1) return
  appearanceGestureHost.transact(
    'Path appearance',
    (draft) => resetGraphicPathStyle(draft, sel[0]!.id),
    'Appearance reset.',
  )
}

function resetStrokeAppearanceUi(): void {
  const sel = appearanceStrokeSelection.value
  if (!sel || sel.length !== 1) return
  appearanceGestureHost.transact(
    'Stroke appearance',
    (draft) => resetStrokeAppearance(draft, sel[0]!.id),
    'Appearance reset.',
  )
}

function resetBlockAppearanceUi(): void {
  const sel = appearanceBlockSelection.value
  if (!sel || sel.length !== 1 || !sel[0]!.style) return
  appearanceGestureHost.transact(
    'Reset block appearance',
    (draft) => resetBlockStyle(draft, sel[0]!.id),
    'Appearance reset.',
  )
}

function blockAppearanceApply(blockIds: readonly string[]) {
  return {
    applyFillColour: (draft: DiagramDocument, colour: string) =>
      applyBlockFillColour(draft, blockIds, colour),
    applyFillTransparent: (draft: DiagramDocument, transparent: boolean) =>
      applyBlockFillTransparent(draft, blockIds, transparent),
    applyFillOpacity: (draft: DiagramDocument, opacity: number) =>
      applyBlockFillOpacity(draft, blockIds, opacity),
    applyStrokeColour: (draft: DiagramDocument, colour: string) =>
      applyBlockStrokeColour(draft, blockIds, colour),
    applyStrokeOpacity: (draft: DiagramDocument, opacity: number) =>
      applyBlockStrokeOpacity(draft, blockIds, opacity),
    applyStrokeWidth: (draft: DiagramDocument, width: number) =>
      applyBlockStrokeWidth(draft, blockIds, width),
    applyStrokePattern: (draft: DiagramDocument, pattern: import('../core/document').StrokePattern) =>
      applyBlockStrokePattern(draft, blockIds, pattern),
    applyTextColour: (draft: DiagramDocument, colour: string) =>
      applyBlockTextColour(draft, blockIds, colour),
  }
}

watch(
  () =>
    `${[...selected.value].sort().join(',')}|${[...selectedGraphicPathIds.value].sort().join(',')}|${[...selectedStrokeIds.value].sort().join(',')}`,
  () => {
    if (edits().isGesturing && !hasPhysicalDocumentGesture()) {
      cancelActiveDocumentGesture()
    }
    clearAppearanceLiveOpacityPreviews()
  },
)

function strokeAppearanceApply(strokeIds: readonly string[]) {
  return {
    applyColour: (draft: DiagramDocument, colour: string) =>
      applyFreehandStrokeColour(draft, strokeIds, colour),
    applyOpacity: (draft: DiagramDocument, opacity: number) =>
      applyFreehandStrokeOpacity(draft, strokeIds, opacity),
    applyBrushSize: (draft: DiagramDocument, size: number) =>
      applyFreehandStrokeBrushSize(draft, strokeIds, size),
  }
}

/** UA1a-Fix2-Fix1 — multi-select uniform anchor only when selection is not a formal group. */
const memberUniformResizeAnchorId = computed(() => {
  if (mixedKindSelectionActive.value || activeGroup.value) return null
  return selectionUniformGroupResizeAnchor(doc.value, [...selected.value])
})

const groupResizeUi = computed(() => {
  const group = activeGroup.value
  if (!group || tool.value !== 'select' || portDrag !== null) return null
  const mode = groupResizeMode(doc.value, group.blockIds)
  if (mode === 'disabled') return null
  const bounds = boundsOfBlocks(doc.value, group.blockIds)
  if (!bounds) return null
  const handleList = mode === 'uniform' ? GROUP_UNIFORM_RESIZE_HANDLES : RESIZE_HANDLES
  const size = chromeWorld(6)
  const hitR = chromeWorld(8)
  return {
    mode,
    bounds,
    size,
    hitR,
    handles: handleList.map((handle) => ({
      handle,
      ...resizeHandleCenter(bounds, handle),
    })),
  }
})

const blockContextOpenLabel = computed(() => {
  const menu = contextMenu.value
  if (!menu || menu.kind !== 'block') return null
  const kind = blockOpenKind(menu.blockId)
  if (kind === 'boundary' || kind === 'missing' || kind === 'none') return null
  return kind === 'diagram' ? 'Open implementation' : 'Open as…'
})

function applyBlockContextSelection(blockId: string, event: MouseEvent): void {
  if (event.altKey) {
    selected.value = new Set([blockId])
    return
  }
  const group = primaryGroupForBlock(doc.value, blockId)
  if (group) {
    selected.value = new Set(group.blockIds)
    return
  }
  if (selected.value.has(blockId) && selected.value.size > 1) return
  selected.value = new Set([blockId])
}

const groupSelectionOutline = computed(() => {
  const group = activeGroup.value
  if (!group) return null
  const bounds = boundsOfBlocks(doc.value, group.blockIds)
  if (!bounds) return null
  const pad = 8
  return {
    x: bounds.x - pad,
    y: bounds.y - pad,
    width: bounds.width + pad * 2,
    height: bounds.height + pad * 2,
  }
})

const selectedBlockComponent = computed(() => {
  const block = oneBlock.value
  const current = project.value
  if (!block?.componentId || !current) return null
  return componentById(current, block.componentId)
})

const selectedComponentInstanceCount = computed(() => {
  const comp = selectedBlockComponent.value
  if (!comp || !project.value) return 0
  return instancesOf(project.value, comp.id).length
})

const selectedBlockSymbolName = computed(() => {
  const block = oneBlock.value
  if (!block) return null
  const symId = block.symbolId ?? selectedBlockComponent.value?.symbolId
  if (!symId) return null
  return doc.value.symbols.find((item) => item.id === symId)?.name ?? null
})

const renameComponentDraft = ref('')
const renameComponentFromInstance = ref(false)

const selectedBlockDisplayAlign = computed((): TextAlign => {
  const block = oneBlock.value
  return block ? blockDisplayTextAlign(block) : 'left'
})

const selectedBlockDisplayEm = computed(() => {
  const block = oneBlock.value
  return block ? blockDisplayEm(block) : BLOCK_DISPLAY_DEFAULT_EM
})

const selectedBlockTextFormat = computed(() => {
  const block = oneBlock.value
  return block ? blockTextFormat(block) : 'plain'
})

watch(
  () => {
    const block = oneBlock.value
    if (!block) return ''
    if (blockTextFormat(block) !== 'latex') return ''
    const em = blockDisplayEm(block)
    const text = typeof block.displayText === 'string' ? block.displayText : ''
    if (!text.trim()) return ''
    return `${em}\n${text}`
  },
  (serialized) => {
    if (!serialized) {
      blockMathPreview.value = null
      endMathConsumer('__block-preview__')
      return
    }
    const newline = serialized.indexOf('\n')
    const em = Number(serialized.slice(0, newline))
    const text = serialized.slice(newline + 1)
    const existing = blockMathPreview.value
    if (existing && existing.source === text && existing.em === em) return
    const token = beginMathRequest('__block-preview__')
    void renderMath(text, { em, display: false })
      .then((result) => {
        if (!isMathRequestCurrent('__block-preview__', token)) return
        blockMathPreview.value = result
      })
      .catch((err) => {
        if (!isMathRequestCurrent('__block-preview__', token)) return
        blockMathPreview.value = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          source: text,
          em,
        }
      })
  },
  { immediate: true },
)

watch(
  () => {
    const block = oneBlock.value
    if (!block) return ''
    if (blockTextFormat(block) !== 'markdown') return ''
    const em = blockDisplayEm(block)
    const align = blockDisplayTextAlign(block)
    const text = typeof block.displayText === 'string' ? block.displayText : ''
    if (!text.trim()) return ''
    return `${em}\n${align}\n${text}`
  },
  (serialized) => {
    if (!serialized) {
      blockFormattedPreview.value = null
      endMathConsumer('__block-fmt-preview__')
      return
    }
    const first = serialized.indexOf('\n')
    const second = serialized.indexOf('\n', first + 1)
    const em = Number(serialized.slice(0, first))
    const align = serialized.slice(first + 1, second) as TextAlign
    const text = serialized.slice(second + 1)
    const existing = blockFormattedPreview.value
    if (existing?.ok && existing.source === text && existing.em === em && existing.align === align) return
    const token = beginMathRequest('__block-fmt-preview__')
    void renderFormattedText(text, { em, align, idPrefix: 'bprev_' })
      .then((result) => {
        if (!isMathRequestCurrent('__block-fmt-preview__', token)) return
        blockFormattedPreview.value = result
      })
      .catch((err) => {
        if (!isMathRequestCurrent('__block-fmt-preview__', token)) return
        blockFormattedPreview.value = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          source: text,
          em,
          warnings: [],
        }
      })
  },
  { immediate: true },
)

watch(
  () => {
    const block = oneBlock.value
    if (!block) return ''
    if (blockTextFormat(block) !== 'plain') return ''
    const em = blockDisplayEm(block)
    const align = blockDisplayTextAlign(block)
    const text = typeof block.displayText === 'string' ? block.displayText : ''
    if (!text.trim()) return ''
    return `${em}\n${align}\n${text}`
  },
  (serialized) => {
    if (!serialized) {
      blockPlainPreview.value = null
      endMathConsumer('__block-plain-preview__')
      return
    }
    const first = serialized.indexOf('\n')
    const second = serialized.indexOf('\n', first + 1)
    const em = Number(serialized.slice(0, first))
    const align = serialized.slice(first + 1, second) as TextAlign
    const text = serialized.slice(second + 1)
    const existing = blockPlainPreview.value
    if (existing?.ok && existing.source === text && existing.em === em && existing.align === align) return
    const token = beginMathRequest('__block-plain-preview__')
    void renderPlainDisplayText(text, { em, align, idPrefix: 'bplprev_' })
      .then((result) => {
        if (!isMathRequestCurrent('__block-plain-preview__', token)) return
        blockPlainPreview.value = result
      })
      .catch((err) => {
        if (!isMathRequestCurrent('__block-plain-preview__', token)) return
        blockPlainPreview.value = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          source: text,
          em,
          warnings: [],
        }
      })
  },
  { immediate: true },
)

const expandTarget = computed(() => {
  const block = oneBlock.value
  const current = project.value
  if (!block?.componentId || !current) return null
  const component = current.components.find((item) => item.id === block.componentId)
  if (!component || component.implementation.kind !== 'diagram') return null
  return block
})
const canMakeUnique = computed(() => {
  const block = oneBlock.value
  const current = project.value
  if (!block?.componentId || !current) return false
  return instancesOf(current, block.componentId).length >= 2
})

const marqueeBox = computed(() => {
  const box = marquee.value
  if (!box) return null
  return {
    x: Math.min(box.x, box.x + box.width),
    y: Math.min(box.y, box.y + box.height),
    width: Math.abs(box.width),
    height: Math.abs(box.height),
  }
})

const worldStyle = computed(() => {
  recordWorldStyleComputedEval()
  return {
    transform: `translate(${viewport.value.x}px, ${viewport.value.y}px) scale(${viewport.value.zoom})`,
  }
})

/** Middle-click always pans; left pans only in Pan tool or while Space is held (D5b.5a). */
const panDragButtons = computed(() => panOnDragButtons(tool.value, spaceHeld.value))

const stageCursorClass = computed(() => {
  if (spaceHeld.value || tool.value === 'pan') return 'cursor-pan'
  if (tool.value === 'wire' || tool.value === 'freehand' || tool.value === 'port') return 'cursor-draw'
  return 'cursor-select'
})

function resetInteractionMode(): void {
  tool.value = 'select'
  spaceHeld.value = false
  spacePanMoved = false
  viewPan = null
  portPreview.value = null
  clearWireDraft()
  marquee.value = null
  clip = null
  clipPasteCount = 0
}

function chooseEditorTool(next: Tool): void {
  const previous = tool.value
  const chosen = nextTool(previous, next)
  if (chosen !== 'port') portPreview.value = null
  if (chosen !== 'wire') clearWireDraft()
  if (chosen !== 'freehand') drawing.value = null
  if (chosen !== 'graphic') clearGraphicPathDraft()
  if (chosen !== 'select') marquee.value = null
  tool.value = chosen
  if (chosen === 'select') status.value = 'Select.'
  else if (chosen === 'pan') status.value = 'Pan. Middle-click or Space+drag also pan in any tool.'
  else if (chosen === 'wire')
    status.value = 'LMB: Add point | Double-click: Finish | Esc/Backspace: Undo point | Shift+Esc: Cancel'
  else if (chosen === 'freehand') status.value = 'Freehand.'
  else if (chosen === 'graphic') status.value = `${GRAPHIC_PATH_DRAW_HINT} Mode: ${graphicPathMode.value}.`
  else if (chosen === 'port') status.value = 'Click a block edge to add a port.'
}

function clearGraphicPathDraft(): void {
  graphicPathDraft.value = null
  graphicPathDraftDocumentId.value = null
  graphicPathCursor.value = null
  graphicFreePress = null
}

function graphicPathSnapWorld(event: PointerEvent): Point {
  return gridSnapPoint(clientToWorld(event))
}

const graphicHitStrokeWorld = computed(() => {
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  return GRAPHIC_PATH_HIT_SCREEN_PX / zoom
})

const graphicPathHandleWorld = computed(() => {
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  return { min: 8 / zoom, vertexR: 5.5 / zoom, hitR: 10 / zoom, handleSize: 7 / zoom }
})

const graphicPathEditUi = computed(() => {
  const ids = [...selectedGraphicPathIds.value]
  if (ids.length === 0 || tool.value !== 'select' || mixedKindSelectionActive.value) return null
  const paths = ids
    .map((id) => doc.value.graphicPaths.find((item) => item.id === id))
    .filter((path): path is NonNullable<typeof path> => Boolean(path))
  if (paths.length === 0) return null
  const { min, vertexR, hitR, handleSize } = graphicPathHandleWorld.value
  const allBounds = collectiveInteractionBounds(paths, min)
  const unlocked = paths.filter((path) => path.locked !== true)
  if (paths.length === 1) {
    const path = paths[0]!
    const ibox = interactionBoundsBox(path, min)
    const locked = path.locked === true
    const handles = locked
      ? []
      : resizeHandlesForPath(path).map((handle) => {
          const c = resizeHandleCenter(ibox, handle)
          return { handle, x: c.x, y: c.y }
        })
    const verts = locked ? ([] as Point[]) : worldVertices(path)
    const mode = locked ? ('object' as const) : graphicPathEditMode.value
    return {
      multi: false as const,
      pathId: path.id,
      mode,
      locked,
      bounds: ibox,
      verts,
      handles,
      vertexR,
      hitR,
      handleSize,
      selectedVertex: locked ? null : selectedGraphicVertexIndex.value,
    }
  }
  const handleBounds =
    unlocked.length > 0 ? collectiveInteractionBounds(unlocked, min) : allBounds
  const handles =
    unlocked.length > 0 ? resizeHandlesCenters(handleBounds, collectiveResizeHandles(unlocked)) : []
  return {
    multi: true as const,
    pathIds: paths.map((path) => path.id),
    mode: 'object' as const,
    locked: unlocked.length === 0,
    bounds: allBounds,
    verts: [] as Point[],
    handles,
    vertexR,
    hitR,
    handleSize,
    selectedVertex: null as number | null,
  }
})

const strokeEditUi = computed(() => {
  const ids = [...selectedStrokeIds.value]
  if (
    ids.length === 0 ||
    tool.value !== 'select' ||
    selected.value.size > 0 ||
    hasGraphicPathSelection.value ||
    mixedKindSelectionActive.value
  ) {
    return null
  }
  const strokes = ids
    .map((id) => doc.value.strokes.find((item) => item.id === id))
    .filter((stroke): stroke is NonNullable<typeof stroke> => Boolean(stroke))
  if (strokes.length === 0) return null
  const { min, hitR, handleSize } = graphicPathHandleWorld.value
  const unlocked = strokes.filter((stroke) => stroke.locked !== true)
  const allBounds =
    strokes.length === 1
      ? strokeInteractionBounds(strokes[0]!, min)
      : collectiveStrokeInteractionBounds(strokes, min)
  const ibox =
    unlocked.length > 0
      ? unlocked.length === 1
        ? strokeInteractionBounds(unlocked[0]!, min)
        : collectiveStrokeInteractionBounds(unlocked, min)
      : allBounds
  const handles =
    unlocked.length === 0
      ? []
      : unlocked.length === 1
        ? resizeHandlesForStroke(unlocked[0]!).map((handle) => {
            const c = resizeHandleCenter(ibox, handle)
            return { handle, x: c.x, y: c.y }
          })
        : resizeHandlesCentersForStrokes(ibox, collectiveResizeHandlesForStrokes(unlocked))
  return {
    multi: strokes.length > 1,
    strokeIds: strokes.map((stroke) => stroke.id),
    locked: unlocked.length === 0,
    bounds: allBounds,
    handles,
    hitR,
    handleSize,
  }
})

const graphicPathPreviewPoints = computed((): Point[] | null => {
  const draft = graphicPathDraft.value
  if (!draft) return null
  const pts = [...draft.worldPoints]
  const cursor = graphicPathCursor.value
  if (cursor) pts.push(cursor)
  return pts
})

function commitGraphicPathFromDraft(forceClose = false): void {
  const draft = graphicPathDraft.value
  if (!draft) return
  const ownerId = graphicPathDraftDocumentId.value
  if (ownerId && ownerId !== doc.value.id) {
    clearGraphicPathDraft()
    status.value = 'Graphic path cancelled (sheet changed).'
    return
  }
  const built = tryCommitGraphicPathDraft(draft, forceClose)
  if (!built.commit) {
    status.value = built.reason || 'Invalid path.'
    return
  }
  let createdId: string | null = null
  const ok = executeSheetTransaction('Draw graphic path', (sheet) => {
    createdId = addGraphicPath(sheet, built.commit!).id
  })
  clearGraphicPathDraft()
  if (!ok || !createdId) return
  selected.value = new Set()
  selectedPort.value = null
  selectedSegment.value = null
  clearStrokeSelection()
  focusGraphicPathSelection([createdId])
  refreshHistory()
  status.value = 'Graphic path added.'
}

function cancelGraphicPathDraftEntirely(): void {
  clearGraphicPathDraft()
  status.value = 'Graphic path cancelled.'
}

function applyGraphicPathStepUndo(): void {
  const draft = graphicPathDraft.value
  if (!draft) return
  const step = undoGraphicPathStep(draft)
  if (step.cancelled) {
    clearGraphicPathDraft()
    status.value = 'Graphic path cancelled.'
    return
  }
  graphicPathDraft.value = step.draft
  status.value = GRAPHIC_PATH_DRAW_HINT
}

function applyGraphicPathPointerHit(event: PointerEvent): void {
  const world = graphicPathSnapWorld(event)
  const mode = graphicPathMode.value
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  const closeTol = hitToleranceWorld(zoom)
  let draft = graphicPathDraft.value

  if (draft && shouldClosePolygon(draft, world, closeTol)) {
    commitGraphicPathFromDraft(true)
    return
  }

  if (mode === 'line' && draft && draft.worldPoints.length === 1) {
    draft = appendGraphicPathVertex(draft, world)
    graphicPathDraft.value = draft
    commitGraphicPathFromDraft()
    return
  }

  if (draft && (mode === 'polyline' || mode === 'polygon')) {
    const stamp = { t: performance.now(), x: event.clientX, y: event.clientY }
    const doubled = isDoublePress(graphicFreePress, stamp) || event.detail >= 2
    graphicFreePress = stamp
    if (doubled) {
      commitGraphicPathFromDraft(mode === 'polygon')
      return
    }
  } else {
    graphicFreePress = null
  }

  if (!draft) {
    graphicPathDraft.value = startGraphicPathDraft(mode, world)
    graphicPathDraftDocumentId.value = doc.value.id
    graphicPathCursor.value = world
    if (mode === 'line') status.value = 'Line: choose second point.'
    else status.value = GRAPHIC_PATH_DRAW_HINT
    return
  }

  graphicPathDraft.value = appendGraphicPathVertex(draft, world)
  graphicPathCursor.value = world
  status.value = GRAPHIC_PATH_DRAW_HINT
}

const graphicPathWindowCapture = { capture: true } as const

const strokeWindowCapture = { capture: true } as const

function clearGraphicPathEditListeners(): void {
  window.removeEventListener('pointermove', onGraphicPathBodyMove, graphicPathWindowCapture)
  window.removeEventListener('pointerup', onGraphicPathBodyEnd, graphicPathWindowCapture)
  window.removeEventListener('pointercancel', onGraphicPathBodyCancel, graphicPathWindowCapture)
  window.removeEventListener('pointermove', onGraphicPathVertexMove, graphicPathWindowCapture)
  window.removeEventListener('pointerup', onGraphicPathVertexEnd, graphicPathWindowCapture)
  window.removeEventListener('pointercancel', onGraphicPathVertexCancel, graphicPathWindowCapture)
  window.removeEventListener('pointermove', onGraphicPathResizeMove, graphicPathWindowCapture)
  window.removeEventListener('pointerup', onGraphicPathResizeEnd, graphicPathWindowCapture)
  window.removeEventListener('pointercancel', onGraphicPathResizeCancel, graphicPathWindowCapture)
}

function clearStrokeEditListeners(): void {
  window.removeEventListener('pointermove', onStrokeBodyMove, strokeWindowCapture)
  window.removeEventListener('pointerup', onStrokeBodyEnd, strokeWindowCapture)
  window.removeEventListener('pointercancel', onStrokeBodyCancel, strokeWindowCapture)
  window.removeEventListener('pointermove', onStrokeResizeMove, strokeWindowCapture)
  window.removeEventListener('pointerup', onStrokeResizeEnd, strokeWindowCapture)
  window.removeEventListener('pointercancel', onStrokeResizeCancel, strokeWindowCapture)
}

/** Unsnapped world point for drag thresholds and duplicate offsets (matches block drag). */
function graphicPathPointerWorld(event: PointerEvent): Point {
  return clientToWorld(event)
}

function stopStrokeGestures(): void {
  strokeBodyDrag = null
  strokeResizeDrag = null
  clearStrokeEditListeners()
}

function stopGraphicPathGestures(): void {
  graphicPathBodyDrag = null
  graphicPathVertexDrag = null
  graphicPathResizeDrag = null
  clearGraphicPathEditListeners()
  clearMixedKindClickPending()
  stopStrokeGestures()
}

function graphicPathMinWorld(): number {
  return graphicPathHandleWorld.value.min
}

function graphicPathIdsForDuplicate(ids: Iterable<string>): string[] {
  return [...ids].filter((id) => doc.value.graphicPaths.some((path) => path.id === id))
}

function graphicPathDragOrigins(pathIds: string[]): Map<string, GraphicPathSnapshot> {
  const origins = new Map<string, GraphicPathSnapshot>()
  for (const id of pathIds) {
    const path = doc.value.graphicPaths.find((item) => item.id === id)
    if (path && !path.locked) origins.set(id, snapshotGraphicPath(path))
  }
  return origins
}

function clearMixedKindClickPending(): void {
  mixedKindClickPending = null
  window.removeEventListener('pointerup', onMixedKindClickPointerUp, mixedKindClickWindowCapture)
  window.removeEventListener('pointercancel', onMixedKindClickPointerCancel, mixedKindClickWindowCapture)
  window.removeEventListener('pointermove', onMixedKindClickPointerMove, mixedKindClickWindowCapture)
}

function clearMixedBodyDragListeners(): void {
  window.removeEventListener('pointermove', onMixedBodyMove, mixedBodyWindowCapture)
  window.removeEventListener('pointerup', onMixedBodyEnd, mixedBodyWindowCapture)
  window.removeEventListener('pointercancel', onMixedBodyCancel, mixedBodyWindowCapture)
}

function stopMixedBodyGestures(): void {
  if (mixedBodyDrag) {
    try {
      if (document.body.hasPointerCapture?.(mixedBodyDrag.pointerId)) {
        document.body.releasePointerCapture(mixedBodyDrag.pointerId)
      }
    } catch {
      /* ignore */
    }
  }
  mixedBodyDrag = null
  clearMixedBodyDragListeners()
}

function mixedSelectionDuplicateRefs(): ObjectRef[] {
  const refs = normalizeRefs(canonicalSelection.value)
  return refs.filter((r) => selectionSupportsOperation([r], 'duplicate'))
}

function mixedSelectionIsSelectedRef(ref: ObjectRef): boolean {
  return canonicalSelection.value.some((item) => item.kind === ref.kind && item.id === ref.id)
}

function attachMixedBodyDragListeners(event: PointerEvent): void {
  window.addEventListener('pointermove', onMixedBodyMove, mixedBodyWindowCapture)
  window.addEventListener('pointerup', onMixedBodyEnd, mixedBodyWindowCapture)
  window.addEventListener('pointercancel', onMixedBodyCancel, mixedBodyWindowCapture)
  mixedBlockGestureClickSuppressed = true
  try {
    document.body.setPointerCapture(event.pointerId)
  } catch {
    /* ignore */
  }
}

function mixedBodyDragPointerOrigin(event: PointerEvent): Point {
  const pending = mixedKindClickPending
  if (pending) return clientToWorld({ clientX: pending.clientX, clientY: pending.clientY })
  return clientToWorld(event)
}

function beginMixedBodyDrag(event: PointerEvent): boolean {
  const refs = normalizeRefs(canonicalSelection.value)
  if (!selectionSupportsOperation(refs, 'move')) return false
  const movable = refsPermittedForOperation(doc.value, refs, 'move')
  if (movable.length === 0) return false
  const baselines = captureMixedMoveBaselines(doc.value, movable)
  const baselineAnchor = movableUnionTopLeft(doc.value, movable)
  if (!baselineAnchor) return false
  if (edits().isGesturing) cancelActiveDocumentGesture()
  mixedBodyDrag = {
    mode: 'move',
    movable,
    baselines,
    baselineAnchor,
    pointerOrigin: mixedBodyDragPointerOrigin(event),
    documentId: doc.value.id,
    cancelled: false,
    lastDx: 0,
    lastDy: 0,
    pointerId: event.pointerId,
  }
  beginSheetLocalDocumentGesture('Move selection')
  const blockIds = movable.filter((r) => r.kind === 'block').map((r) => r.id)
  if (blockIds.length > 0) setBlockPlacementPreviewMovedIds(new Set(blockIds))
  attachMixedBodyDragListeners(event)
  return true
}

function beginMixedBodyDuplicateDrag(event: PointerEvent): boolean {
  const sourceSelectionRefs = mixedSelectionDuplicateRefs()
  if (sourceSelectionRefs.length === 0) return false
  const fragment = captureSelectionFragment(doc.value, sourceSelectionRefs)
  if (!fragment || !fragmentHasPasteableContent(fragment)) return false
  if (edits().isGesturing) cancelActiveDocumentGesture()
  const emptyBaselines: MixedMoveBaselines = { blocks: new Map(), paths: new Map(), strokes: new Map() }
  const duplicatePreview: MixedShiftDragDuplicatePreviewState = {
    fragment,
    pasteIdentity: null,
    duplicateBaseDx: 0,
    duplicateBaseDy: 0,
    createdMovable: [],
    baselines: emptyBaselines,
  }
  mixedBodyDrag = {
    mode: 'duplicate',
    movable: [],
    baselines: emptyBaselines,
    baselineAnchor: { minX: 0, minY: 0 },
    pointerOrigin: mixedBodyDragPointerOrigin(event),
    documentId: doc.value.id,
    cancelled: false,
    lastDx: 0,
    lastDy: 0,
    pointerId: event.pointerId,
    sourceSelectionRefs,
    duplicatePreview,
  }
  beginSheetLocalDocumentGesture('Duplicate selection')
  status.value = 'Duplicating… release to place, Esc to cancel.'
  attachMixedBodyDragListeners(event)
  return true
}

function onMixedBodyMove(event: PointerEvent): void {
  const dragState = mixedBodyDrag
  if (!dragState || dragState.cancelled || gestureLatch.isClosing || dragState.documentId !== doc.value.id) return
  const world = clientToWorld(event)
  const dx = world.x - dragState.pointerOrigin.x
  const dy = world.y - dragState.pointerOrigin.y
  dragState.lastDx = dx
  dragState.lastDy = dy
  if (dragState.mode === 'duplicate') {
    const preview = dragState.duplicatePreview
    if (!preview) return
    let adoptRefs: ObjectRef[] | null = null
    edits().preview((draft) => {
      const { selectionRefs, firstInstance } = applyMixedShiftDragDuplicatePreview(draft, preview, dx, dy)
      if (firstInstance) {
        const anchor = movableUnionTopLeft(draft, selectionRefs)
        if (anchor) dragState.baselineAnchor = anchor
        adoptRefs = selectionRefs
      }
    })
    if (adoptRefs) applyCanonicalObjectRefs(adoptRefs)
    return
  }
  edits().preview((draft) => {
    applyMixedMoveFromBaselines(draft, dragState.movable, dragState.baselines, dx, dy)
  })
}

function finishMixedBodyGesture(commit: boolean): void {
  const dragState = mixedBodyDrag
  clearMixedBodyDragListeners()
  setBlockPlacementPreviewMovedIds(null)
  if (!dragState || dragState.cancelled || gestureLatch.isClosing) {
    const sourceRefs = dragState?.sourceSelectionRefs
    mixedBodyDrag = null
    if (edits().isGesturing) cancelActiveDocumentGesture()
    if (sourceRefs?.length) applyCanonicalObjectRefs(sourceRefs)
    return
  }
  const mode = dragState.mode
  const movable = dragState.movable
  const baselines = dragState.baselines
  const baselineAnchor = dragState.baselineAnchor
  const rawDx = dragState.lastDx
  const rawDy = dragState.lastDy
  const sourceSelectionRefs = dragState.sourceSelectionRefs
  const duplicatePreview = dragState.duplicatePreview
  mixedBodyDrag = null
  if (!commit) {
    cancelActiveDocumentGesture('Gesture cancelled.')
    if (sourceSelectionRefs?.length) applyCanonicalObjectRefs(sourceSelectionRefs)
    return
  }
  if (!duplicateDragMoved(rawDx, rawDy)) {
    cancelActiveDocumentGesture()
    if (mode === 'duplicate' && sourceSelectionRefs?.length) {
      applyCanonicalObjectRefs(sourceSelectionRefs)
    }
    return
  }
  if (mode === 'duplicate') {
    if (!duplicatePreview?.pasteIdentity) {
      cancelActiveDocumentGesture()
      if (sourceSelectionRefs?.length) applyCanonicalObjectRefs(sourceSelectionRefs)
      return
    }
    const moveRawDx = rawDx - duplicatePreview.duplicateBaseDx
    const moveRawDy = rawDy - duplicatePreview.duplicateBaseDy
    const { dx, dy } = effectivePointerMoveDelta(
      baselineAnchor,
      moveRawDx,
      moveRawDy,
      activeSnapEnabled(),
      activeSnapSpacing(),
    )
    if (dx === 0 && dy === 0 && moveRawDx === 0 && moveRawDy === 0) {
      cancelActiveDocumentGesture()
      if (sourceSelectionRefs?.length) applyCanonicalObjectRefs(sourceSelectionRefs)
      return
    }
    const recorded = commitDocumentGesture((draft) => {
      applyMixedShiftDragDuplicateCommit(
        draft,
        duplicatePreview,
        rawDx,
        rawDy,
        baselineAnchor,
        activeSnapEnabled(),
        activeSnapSpacing(),
      )
    })
    if (recorded) {
      applyCanonicalObjectRefs(duplicatePreview.createdMovable)
      const count = duplicatePreview.createdMovable.length
      status.value = count === 1 ? 'Object duplicated.' : `Duplicated ${count} objects.`
    } else if (sourceSelectionRefs?.length) {
      applyCanonicalObjectRefs(sourceSelectionRefs)
    }
    return
  }
  const { dx, dy } = effectivePointerMoveDelta(
    baselineAnchor,
    rawDx,
    rawDy,
    activeSnapEnabled(),
    activeSnapSpacing(),
  )
  if (dx === 0 && dy === 0) {
    cancelActiveDocumentGesture()
    return
  }
  const recorded = commitDocumentGesture((draft) => {
    applyMixedMoveFromBaselines(draft, movable, baselines, dx, dy)
  })
  if (recorded) {
    status.value = movable.length === 1 ? 'Object moved.' : `Moved ${movable.length} objects.`
  }
}

function onMixedBodyEnd(): void {
  finishMixedBodyGesture(true)
}

function onMixedBodyCancel(): void {
  if (!mixedBodyDrag || gestureLatch.isClosing) return
  mixedBodyDrag.cancelled = true
  finishMixedBodyGesture(false)
}

function tryBeginMixedBodyDragFromPending(event: PointerEvent): boolean {
  const pending = mixedKindClickPending
  if (!pending) return false
  const started =
    pending.gestureIntent === 'duplicate' ? beginMixedBodyDuplicateDrag(event) : beginMixedBodyDrag(event)
  if (started) {
    clearMixedKindClickPending()
    if (mixedBodyDrag?.mode === 'duplicate') onMixedBodyMove(event)
  } else if (duplicateDragMoved(pending.maxMove, 0)) mixedBlockGestureClickSuppressed = true
  return started
}

function onMixedKindClickPointerMove(event: PointerEvent): void {
  const pending = mixedKindClickPending
  if (!pending) return
  const move = Math.hypot(event.clientX - pending.clientX, event.clientY - pending.clientY)
  if (move > pending.maxMove) pending.maxMove = move
  if (duplicateDragMoved(pending.maxMove, 0)) {
    tryBeginMixedBodyDragFromPending(event)
  }
}

function onMixedKindClickPointerUp(event: PointerEvent): void {
  if (mixedBodyDrag) return
  const pending = mixedKindClickPending
  if (!pending) return
  clearMixedKindClickPending()
  const endMove = Math.hypot(event.clientX - pending.clientX, event.clientY - pending.clientY)
  const moved = Math.max(pending.maxMove, endMove)
  if (duplicateDragMoved(moved, 0)) {
    mixedBlockGestureClickSuppressed = true
    return
  }
  if (pending.additiveSelectionOnPointerDown) return
  applyCanonicalObjectClick(canonicalClickInput(pending.ref, event, pending.locked))
}

function onMixedKindClickPointerCancel(): void {
  clearMixedKindClickPending()
}

function handleMixedKindObjectPointerDown(clickRef: ObjectRef, event: PointerEvent, locked: boolean): void {
  if (edits().isGesturing) cancelActiveDocumentGesture()
  preview.value = null
  const shift = event.shiftKey || event.getModifierState('Shift')
  const alt = explicitLockedSelectionRequested(event.altKey)
  const gestureIntent: 'move' | 'duplicate' =
    shift && !alt && blockDragMode(true) === 'duplicate' ? 'duplicate' : 'move'
  if (alt || (shift && gestureIntent === 'move')) {
    clearMixedKindClickPending()
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    event.preventDefault()
    return
  }
  let additiveSelectionOnPointerDown = false
  if (shift && gestureIntent === 'duplicate' && !mixedSelectionIsSelectedRef(clickRef)) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    additiveSelectionOnPointerDown = true
  }
  clearMixedKindClickPending()
  mixedKindClickPending = {
    ref: clickRef,
    clientX: event.clientX,
    clientY: event.clientY,
    locked,
    maxMove: 0,
    gestureIntent,
    additiveSelectionOnPointerDown,
  }
  window.addEventListener('pointermove', onMixedKindClickPointerMove, mixedKindClickWindowCapture)
  window.addEventListener('pointerup', onMixedKindClickPointerUp, mixedKindClickWindowCapture)
  window.addEventListener('pointercancel', onMixedKindClickPointerCancel, mixedKindClickWindowCapture)
  event.preventDefault()
}

function onGraphicPathPointerDown(pathId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  event.stopPropagation()
  const path = doc.value.graphicPaths.find((item) => item.id === pathId)
  if (!path) return
  const includeLocked = explicitLockedSelectionRequested(event.altKey)
  const shift = event.shiftKey || event.getModifierState('Shift')
  const locked = path.locked === true
  const clickRef = { kind: 'graphicPath' as const, id: pathId }
  if (typeof document !== 'undefined' && document.body.dataset.c2eDriver === 'ready') {
    document.body.dataset.gpLastPathPointerDownShift = shift ? '1' : '0'
  }
  if (mixedKindSelectionActive.value) {
    handleMixedKindObjectPointerDown(clickRef, event, locked)
    return
  }
  if (locked && !includeLocked) {
    if (shift && graphicPathIsSelected(pathId)) {
      applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    }
    return
  }
  if (edits().isGesturing) cancelActiveDocumentGesture()
  preview.value = null
  if (locked && includeLocked && shift) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (!locked && shift && includeLocked) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (shift && shiftPointerUsesCanonicalKindMerge(clickRef)) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (!locked && blockDragMode(pointerShiftKey(event)) === 'duplicate') {
    beginGraphicPathBodyDrag(pathId, event, 'duplicate')
    return
  }
  if (locked && includeLocked) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (!graphicPathIsSelected(pathId)) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
  } else if (selectedGraphicPathIds.value.size === 1 && graphicPathEditMode.value === 'object') {
    selectedGraphicVertexIndex.value = null
  }
  const activeIds = unlockedGraphicPathIds(
    selectedGraphicPathIds.value.has(pathId) ? selectedGraphicPathIds.value : [pathId],
  )
  if (activeIds.length === 0) return
  beginGraphicPathBodyDrag(pathId, event, 'move')
}

function beginGraphicPathBodyDrag(
  anchorPathId: string,
  event: PointerEvent,
  mode: 'move' | 'duplicate',
  captureEl: Element | null = event.currentTarget instanceof Element ? event.currentTarget : null,
  startWorldOverride?: Point,
): void {
  const selection =
    selectedGraphicPathIds.value.has(anchorPathId) ? selectedGraphicPathIds.value : new Set([anchorPathId, ...selectedGraphicPathIds.value])
  const pathIds =
    mode === 'duplicate' ? graphicPathIdsForDuplicate(selection) : unlockedGraphicPathIds(selection)
  if (pathIds.length === 0) return
  const origins = graphicPathDragOrigins(pathIds)
  if (mode === 'move' && origins.size === 0) return
  graphicPathBodyDrag = {
    anchorPathId: anchorPathId,
    pathIds: mode === 'duplicate' ? pathIds : [...origins.keys()],
    origins,
    startWorld: startWorldOverride ?? graphicPathPointerWorld(event),
    documentId: doc.value.id,
    cancelled: false,
    mode,
    lastDx: 0,
    lastDy: 0,
    createdIds: [],
    pointerId: event.pointerId,
    captureEl,
  }
  beginDocumentGesture()
  clearGraphicPathEditListeners()
  window.addEventListener('pointermove', onGraphicPathBodyMove, graphicPathWindowCapture)
  window.addEventListener('pointerup', onGraphicPathBodyEnd, graphicPathWindowCapture)
  window.addEventListener('pointercancel', onGraphicPathBodyCancel, graphicPathWindowCapture)
  if (mode === 'duplicate') {
    status.value = 'Duplicating… release to place, Esc to cancel.'
    if (typeof document !== 'undefined' && document.body.dataset.c2eDriver === 'ready') {
      document.body.dataset.graphicPathShiftPhase = 'duplicate-drag'
    }
  }
  try {
    ;(captureEl ?? document.body).setPointerCapture(event.pointerId)
  } catch {
    /* ignore */
  }
}

function onGraphicPathBodyMove(event: PointerEvent): void {
  const dragState = graphicPathBodyDrag
  if (!dragState || dragState.cancelled || gestureLatch.isClosing || dragState.documentId !== doc.value.id) return
  const world = graphicPathPointerWorld(event)
  const dx = world.x - dragState.startWorld.x
  const dy = world.y - dragState.startWorld.y
  dragState.lastDx = dx
  dragState.lastDy = dy
  edits().preview((draft) => {
    if (dragState.mode === 'duplicate') {
      dragState.createdIds = duplicateGraphicPaths(draft, dragState.pathIds, dx, dy)
      return
    }
    const moved = collectiveTranslateSnapshots(dragState.origins, dx, dy)
    for (const [id, snap] of moved) applyGraphicPathSnapshot(draft, id, snap)
  })
}

function finishGraphicPathBodyGesture(commit: boolean): void {
  const dragState = graphicPathBodyDrag
  clearGraphicPathEditListeners()
  if (!dragState || dragState.cancelled || gestureLatch.isClosing) {
    graphicPathBodyDrag = null
    if (edits().isGesturing) cancelActiveDocumentGesture()
    return
  }
  const mode = dragState.mode
  const anchorPathId = dragState.anchorPathId
  const moved = duplicateDragMoved(dragState.lastDx, dragState.lastDy)
  graphicPathBodyDrag = null
  if (!commit) {
    cancelActiveDocumentGesture()
    return
  }
  if (mode === 'duplicate' && !moved) {
    cancelActiveDocumentGesture()
    toggleGraphicPathInSelection(anchorPathId)
    if (typeof document !== 'undefined' && document.body.dataset.c2eDriver === 'ready') {
      document.body.dataset.graphicPathShiftPhase = 'toggle'
    }
    return
  }
  if (mode === 'move' && !moved) {
    cancelActiveDocumentGesture()
    return
  }
  if (mode === 'duplicate') {
    const created = [...dragState.createdIds]
    commitDocumentGesture()
    if (created.length > 0) focusGraphicPathSelection(created)
    if (typeof document !== 'undefined' && document.body.dataset.c2eDriver === 'ready') {
      document.body.dataset.graphicPathShiftPhase = 'duplicate'
    }
    status.value = `Duplicated ${created.length} graphic path${created.length === 1 ? '' : 's'}.`
    return
  }
  let changed = false
  for (const [id, origin] of dragState.origins) {
    const pathNow = doc.value.graphicPaths.find((p) => p.id === id)
    if (!pathNow) continue
    if (Math.abs(pathNow.x - origin.x) > 1e-6 || Math.abs(pathNow.y - origin.y) > 1e-6) changed = true
  }
  if (!changed) {
    cancelActiveDocumentGesture()
    return
  }
  commitDocumentGesture()
  status.value =
    dragState.pathIds.length > 1
      ? `Moved ${dragState.pathIds.length} graphic paths.`
      : 'Graphic path moved.'
}

function onGraphicPathBodyEnd(): void {
  finishGraphicPathBodyGesture(true)
}

function onGraphicPathBodyCancel(): void {
  if (!graphicPathBodyDrag || gestureLatch.isClosing) return
  graphicPathBodyDrag.cancelled = true
  cancelActiveDocumentGesture('Graphic path move cancelled.')
}

function beginGraphicPathVertexDrag(pathId: string, vertexIndex: number, event: PointerEvent): void {
  const path = doc.value.graphicPaths.find((item) => item.id === pathId)
  if (!path) return
  graphicPathVertexDrag = {
    pathId,
    vertexIndex,
    origin: snapshotGraphicPath(path),
    documentId: doc.value.id,
    cancelled: false,
  }
  beginDocumentGesture()
  clearGraphicPathEditListeners()
  window.addEventListener('pointermove', onGraphicPathVertexMove, graphicPathWindowCapture)
  window.addEventListener('pointerup', onGraphicPathVertexEnd, graphicPathWindowCapture)
  window.addEventListener('pointercancel', onGraphicPathVertexCancel, graphicPathWindowCapture)
  ;(event.currentTarget as Element)?.setPointerCapture?.(event.pointerId)
  event.stopPropagation()
  event.preventDefault()
}

function onGraphicPathVertexMove(event: PointerEvent): void {
  const dragState = graphicPathVertexDrag
  if (!dragState || dragState.cancelled || gestureLatch.isClosing || dragState.documentId !== doc.value.id) return
  const world = gridSnapPoint(clientToWorld(event))
  edits().preview((draft) => {
    const moved = moveVertexWorld(dragState.origin, dragState.vertexIndex, world)
    if ('reason' in moved) {
      applyGraphicPathSnapshot(draft, dragState.pathId, dragState.origin)
      return
    }
    applyGraphicPathSnapshot(draft, dragState.pathId, moved)
  })
}

function onGraphicPathVertexEnd(): void {
  const dragState = graphicPathVertexDrag
  clearGraphicPathEditListeners()
  if (!dragState || dragState.cancelled || gestureLatch.isClosing) {
    graphicPathVertexDrag = null
    if (edits().isGesturing) cancelActiveDocumentGesture()
    return
  }
  graphicPathVertexDrag = null
  const path = doc.value.graphicPaths.find((p) => p.id === dragState.pathId)
  const unchanged =
    path &&
    path.x === dragState.origin.x &&
    path.y === dragState.origin.y &&
    JSON.stringify(path.points) === JSON.stringify(dragState.origin.points)
  if (unchanged) {
    cancelActiveDocumentGesture()
    return
  }
  commitDocumentGesture()
  status.value = 'Vertex moved.'
}

function onGraphicPathVertexCancel(): void {
  if (!graphicPathVertexDrag || gestureLatch.isClosing) return
  graphicPathVertexDrag.cancelled = true
  cancelActiveDocumentGesture('Vertex move cancelled.')
}

function onGraphicPathVertexHandleDown(pathId: string, index: number, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0 || graphicPathEditMode.value !== 'vertex') return
  event.stopPropagation()
  event.preventDefault()
  const path = doc.value.graphicPaths.find((item) => item.id === pathId)
  if (!path || path.locked) return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  selected.value = new Set()
  focusGraphicPathSelection([pathId], true, true)
  setGraphicPathVertexEdit()
  selectedGraphicVertexIndex.value = index
  beginGraphicPathVertexDrag(pathId, index, event)
}

function onGraphicPathResizeStart(handle: ResizeHandle, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  if (selectedGraphicPathIds.value.size === 1 && graphicPathEditMode.value !== 'object') return
  const ui = graphicPathEditUi.value
  if (!ui || ui.mode !== 'object') return
  event.stopPropagation()
  event.preventDefault()
  if (edits().isGesturing) cancelActiveDocumentGesture()
  const pathIds = ui.multi ? ui.pathIds : [ui.pathId]
  const paths = pathIds
    .map((id) => doc.value.graphicPaths.find((item) => item.id === id))
    .filter((path): path is NonNullable<typeof path> => Boolean(path))
  if (paths.length === 0) return
  const min = graphicPathMinWorld()
  graphicPathResizeDrag = {
    pathIds: paths.map((path) => path.id),
    members: collectiveMembersFromPaths(paths),
    handle,
    originInteraction: ui.multi ? collectiveInteractionBounds(paths, min) : interactionBoundsBox(paths[0]!, min),
    documentId: doc.value.id,
    cancelled: false,
  }
  beginDocumentGesture()
  clearGraphicPathEditListeners()
  window.addEventListener('pointermove', onGraphicPathResizeMove, graphicPathWindowCapture)
  window.addEventListener('pointerup', onGraphicPathResizeEnd, graphicPathWindowCapture)
  window.addEventListener('pointercancel', onGraphicPathResizeCancel, graphicPathWindowCapture)
  ;(event.currentTarget as Element)?.setPointerCapture?.(event.pointerId)
}

function onGraphicPathResizeMove(event: PointerEvent): void {
  const dragState = graphicPathResizeDrag
  if (!dragState || dragState.cancelled || gestureLatch.isClosing || dragState.documentId !== doc.value.id) return
  const uniform = event.shiftKey
  const pointer = gridSnapPoint(clientToWorld(event))
  edits().preview((draft) => {
    if (dragState.members.length === 1) {
      const member = dragState.members[0]!
      const scaled = resizeGraphicPathFromPointer(
        member.snap,
        member.baselineWorld,
        dragState.originInteraction,
        dragState.handle,
        pointer,
        activeSnapEnabled(),
        activeSnapSpacing(),
        uniform,
        graphicPathMinWorld(),
      )
      if ('reason' in scaled) return
      applyGraphicPathSnapshot(draft, member.pathId, scaled)
      return
    }
    const scaled = collectiveResizeFromPointer(
      dragState.members,
      dragState.originInteraction,
      dragState.handle,
      pointer,
      activeSnapEnabled(),
      activeSnapSpacing(),
      uniform,
      graphicPathMinWorld(),
    )
    if ('reason' in scaled) return
    for (const [id, snap] of scaled) applyGraphicPathSnapshot(draft, id, snap)
  })
}

function onGraphicPathResizeEnd(): void {
  const dragState = graphicPathResizeDrag
  clearGraphicPathEditListeners()
  if (!dragState || dragState.cancelled || gestureLatch.isClosing) {
    graphicPathResizeDrag = null
    if (edits().isGesturing) cancelActiveDocumentGesture()
    return
  }
  graphicPathResizeDrag = null
  let unchanged = true
  for (const member of dragState.members) {
    const path = doc.value.graphicPaths.find((p) => p.id === member.pathId)
    if (
      !path ||
      path.x !== member.snap.x ||
      path.y !== member.snap.y ||
      JSON.stringify(path.points) !== JSON.stringify(member.snap.points)
    ) {
      unchanged = false
      break
    }
  }
  if (unchanged) {
    cancelActiveDocumentGesture()
    return
  }
  commitDocumentGesture()
  status.value =
    dragState.members.length > 1
      ? `Resized ${dragState.members.length} graphic paths.`
      : 'Graphic path resized.'
}

function onGraphicPathResizeCancel(): void {
  if (!graphicPathResizeDrag || gestureLatch.isClosing) return
  graphicPathResizeDrag.cancelled = true
  cancelActiveDocumentGesture('Resize cancelled.')
}

function strokePointerWorld(event: PointerEvent): Point {
  return clientToWorld(event)
}

function strokeDragOriginsFromIds(ids: string[]): Map<string, StrokeSnapshot> {
  const strokes = ids
    .map((id) => doc.value.strokes.find((item) => item.id === id))
    .filter((stroke): stroke is NonNullable<typeof stroke> => Boolean(stroke))
  return strokeDragOrigins(strokes)
}

function onStrokePointerDown(strokeId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  event.stopPropagation()
  const stroke = doc.value.strokes.find((item) => item.id === strokeId)
  if (!stroke) return
  const includeLocked = explicitLockedSelectionRequested(event.altKey)
  const shift = event.shiftKey || event.getModifierState('Shift')
  const locked = stroke.locked === true
  const clickRef = { kind: 'stroke' as const, id: strokeId }
  if (mixedKindSelectionActive.value) {
    handleMixedKindObjectPointerDown(clickRef, event, locked)
    return
  }
  if (locked && !includeLocked) {
    if (shift && strokeIsSelected(strokeId)) {
      applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    }
    return
  }
  if (edits().isGesturing) cancelActiveDocumentGesture()
  preview.value = null
  if (locked && includeLocked && shift) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (!locked && shift && includeLocked) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (shift && shiftPointerUsesCanonicalKindMerge(clickRef)) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (!locked && blockDragMode(pointerShiftKey(event)) === 'duplicate') {
    beginStrokeBodyDrag(strokeId, event, 'duplicate')
    return
  }
  if (locked && includeLocked) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
    return
  }
  if (!strokeIsSelected(strokeId)) {
    applyCanonicalObjectClick(canonicalClickInput(clickRef, event, locked))
  }
  const activeIds = unlockedStrokeIds(
    selectedStrokeIds.value.has(strokeId) ? selectedStrokeIds.value : [strokeId],
  )
  if (activeIds.length === 0) return
  beginStrokeBodyDrag(strokeId, event, 'move')
}

function beginStrokeBodyDrag(
  anchorStrokeId: string,
  event: PointerEvent,
  mode: 'move' | 'duplicate',
  captureEl: Element | null = event.currentTarget instanceof Element ? event.currentTarget : null,
  startWorldOverride?: Point,
): void {
  const selection = selectedStrokeIds.value.has(anchorStrokeId)
    ? selectedStrokeIds.value
    : new Set([anchorStrokeId, ...selectedStrokeIds.value])
  const strokeIds =
    mode === 'duplicate' ? strokeIdsForDuplicate(selection) : unlockedStrokeIds(selection)
  if (strokeIds.length === 0) return
  const origins = strokeDragOriginsFromIds(mode === 'duplicate' ? strokeIds : strokeIds)
  if (mode === 'move' && origins.size === 0) return
  strokeBodyDrag = {
    anchorStrokeId,
    strokeIds: mode === 'duplicate' ? strokeIds : [...origins.keys()],
    origins,
    startWorld: startWorldOverride ?? strokePointerWorld(event),
    documentId: doc.value.id,
    cancelled: false,
    mode,
    lastDx: 0,
    lastDy: 0,
    createdIds: [],
    pointerId: event.pointerId,
    captureEl,
  }
  beginDocumentGesture()
  clearStrokeEditListeners()
  window.addEventListener('pointermove', onStrokeBodyMove, strokeWindowCapture)
  window.addEventListener('pointerup', onStrokeBodyEnd, strokeWindowCapture)
  window.addEventListener('pointercancel', onStrokeBodyCancel, strokeWindowCapture)
  if (mode === 'duplicate') {
    status.value = 'Duplicating… release to place, Esc to cancel.'
  }
  try {
    ;(captureEl ?? document.body).setPointerCapture(event.pointerId)
  } catch {
    /* ignore */
  }
}

function onStrokeBodyMove(event: PointerEvent): void {
  const dragState = strokeBodyDrag
  if (!dragState || dragState.cancelled || gestureLatch.isClosing || dragState.documentId !== doc.value.id) return
  const world = strokePointerWorld(event)
  const dx = world.x - dragState.startWorld.x
  const dy = world.y - dragState.startWorld.y
  dragState.lastDx = dx
  dragState.lastDy = dy
  edits().preview((draft) => {
    if (dragState.mode === 'duplicate') {
      dragState.createdIds = duplicateStrokes(draft, dragState.strokeIds, dx, dy)
      return
    }
    const moved = collectiveTranslateStrokeSnapshots(dragState.origins, dx, dy)
    for (const [id, snap] of moved) applyStrokeSnapshot(draft, id, snap)
  })
}

function finishStrokeBodyGesture(commit: boolean): void {
  const dragState = strokeBodyDrag
  clearStrokeEditListeners()
  if (!dragState || dragState.cancelled || gestureLatch.isClosing) {
    strokeBodyDrag = null
    if (edits().isGesturing) cancelActiveDocumentGesture()
    return
  }
  const mode = dragState.mode
  const anchorStrokeId = dragState.anchorStrokeId
  const moved = duplicateDragMoved(dragState.lastDx, dragState.lastDy)
  const strokeIds = dragState.strokeIds
  strokeBodyDrag = null
  if (!commit) {
    cancelActiveDocumentGesture()
    return
  }
  if (mode === 'duplicate' && !moved) {
    cancelActiveDocumentGesture()
    toggleStrokeInSelection(anchorStrokeId)
    return
  }
  if (mode === 'move' && !moved) {
    cancelActiveDocumentGesture()
    return
  }
  if (mode === 'duplicate') {
    const created = [...dragState.createdIds]
    commitDocumentGesture()
    if (created.length > 0) focusStrokeSelection(created)
    status.value = `Duplicated ${created.length} freehand stroke${created.length === 1 ? '' : 's'}.`
    return
  }
  let changed = false
  for (const [id, origin] of dragState.origins) {
    const strokeNow = doc.value.strokes.find((s) => s.id === id)
    if (!strokeNow) continue
    if (JSON.stringify(strokeNow.points) !== JSON.stringify(origin.points)) changed = true
  }
  if (!changed) {
    cancelActiveDocumentGesture()
    return
  }
  commitDocumentGesture()
  status.value =
    strokeIds.length > 1 ? `Moved ${strokeIds.length} freehand strokes.` : 'Freehand stroke moved.'
}

function onStrokeBodyEnd(): void {
  finishStrokeBodyGesture(true)
}

function onStrokeBodyCancel(): void {
  if (!strokeBodyDrag || gestureLatch.isClosing) return
  strokeBodyDrag.cancelled = true
  cancelActiveDocumentGesture('Stroke move cancelled.')
}

function onStrokeResizeStart(handle: ResizeHandle, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  const ui = strokeEditUi.value
  if (!ui) return
  event.stopPropagation()
  event.preventDefault()
  if (edits().isGesturing) cancelActiveDocumentGesture()
  const strokeIds = ui.strokeIds
  const strokes = strokeIds
    .map((id) => doc.value.strokes.find((item) => item.id === id))
    .filter((stroke): stroke is NonNullable<typeof stroke> => Boolean(stroke))
  if (strokes.length === 0) return
  const min = graphicPathMinWorld()
  strokeResizeDrag = {
    strokeIds: strokes.map((stroke) => stroke.id),
    members: collectiveMembersFromStrokes(strokes),
    handle,
    originInteraction: ui.multi ? collectiveStrokeInteractionBounds(strokes, min) : strokeInteractionBounds(strokes[0]!, min),
    documentId: doc.value.id,
    cancelled: false,
  }
  beginDocumentGesture()
  clearStrokeEditListeners()
  window.addEventListener('pointermove', onStrokeResizeMove, strokeWindowCapture)
  window.addEventListener('pointerup', onStrokeResizeEnd, strokeWindowCapture)
  window.addEventListener('pointercancel', onStrokeResizeCancel, strokeWindowCapture)
  ;(event.currentTarget as Element)?.setPointerCapture?.(event.pointerId)
}

function onStrokeResizeMove(event: PointerEvent): void {
  const dragState = strokeResizeDrag
  if (!dragState || dragState.cancelled || gestureLatch.isClosing || dragState.documentId !== doc.value.id) return
  const uniform = event.shiftKey
  const pointer = gridSnapPoint(clientToWorld(event))
  edits().preview((draft) => {
    if (dragState.members.length === 1) {
      const member = dragState.members[0]!
      const scaled = resizeStrokeFromPointer(
        member.snap,
        member.baselineWorld,
        dragState.originInteraction,
        dragState.handle,
        pointer,
        activeSnapEnabled(),
        activeSnapSpacing(),
        uniform,
        graphicPathMinWorld(),
      )
      if ('reason' in scaled) return
      applyStrokeSnapshot(draft, member.strokeId, scaled)
      return
    }
    const scaled = collectiveResizeStrokesFromPointer(
      dragState.members,
      dragState.originInteraction,
      dragState.handle,
      pointer,
      activeSnapEnabled(),
      activeSnapSpacing(),
      uniform,
      graphicPathMinWorld(),
    )
    if ('reason' in scaled) return
    for (const [id, snap] of scaled) applyStrokeSnapshot(draft, id, snap)
  })
}

function onStrokeResizeEnd(): void {
  const dragState = strokeResizeDrag
  clearStrokeEditListeners()
  if (!dragState || dragState.cancelled || gestureLatch.isClosing) {
    strokeResizeDrag = null
    if (edits().isGesturing) cancelActiveDocumentGesture()
    return
  }
  strokeResizeDrag = null
  let unchanged = true
  for (const member of dragState.members) {
    const stroke = doc.value.strokes.find((s) => s.id === member.strokeId)
    if (!stroke || JSON.stringify(stroke.points) !== JSON.stringify(member.snap.points)) {
      unchanged = false
      break
    }
  }
  if (unchanged) {
    cancelActiveDocumentGesture()
    return
  }
  commitDocumentGesture()
  status.value =
    dragState.members.length > 1
      ? `Resized ${dragState.members.length} freehand strokes.`
      : 'Freehand stroke resized.'
}

function onStrokeResizeCancel(): void {
  if (!strokeResizeDrag || gestureLatch.isClosing) return
  strokeResizeDrag.cancelled = true
  cancelActiveDocumentGesture('Resize cancelled.')
}

function commitStrokesLocked(event: Event): void {
  const locked = (event.target as HTMLInputElement).checked
  runUniversalLockUnlock(locked)
}

function nudgeStrokes(dx: number, dy: number): void {
  const ids = unlockedStrokeIds(selectedStrokeIds.value)
  if (ids.length === 0) return
  edits().execute((draft) => {
    const origins = new Map<string, StrokeSnapshot>()
    for (const id of ids) {
      const stroke = draft.strokes.find((item) => item.id === id)
      if (!stroke || stroke.locked) continue
      origins.set(id, snapshotStroke(stroke))
    }
    const moved = nudgeStrokeSnapshotsWithObjectSnap(
      origins,
      dx,
      dy,
      activeSnapEnabled(),
      activeSnapSpacing(),
    )
    for (const [id, snap] of moved) applyStrokeSnapshot(draft, id, snap)
  })
  refreshHistory()
  status.value = ids.length > 1 ? `Nudged ${ids.length} freehand strokes.` : 'Freehand stroke nudged.'
}

function onGraphicPathDblClick(pathId: string, event: MouseEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  if (!graphicPathIsSelected(pathId) || selectedGraphicPathIds.value.size !== 1) return
  event.stopPropagation()
  event.preventDefault()
  const path = doc.value.graphicPaths.find((item) => item.id === pathId)
  if (!path || path.locked) return
  const snap = snapshotGraphicPath(path)
  const world = clientPointToWorld(event.clientX, event.clientY)
  const seg = findClosestSegment(snap, world)
  const tol = hitToleranceWorld(viewport.value.zoom, GRAPHIC_PATH_HIT_SCREEN_PX)
  if (!seg || seg.dist > tol) return
  const inserted = insertVertexOnSegment(snap, seg.segIndex, seg.point)
  if ('reason' in inserted) {
    status.value = inserted.reason
    return
  }
  const ok = executeSheetTransaction('Insert graphic vertex', (sheet) => {
    applyGraphicPathSnapshot(sheet, pathId, inserted)
  })
  if (!ok) return
  setGraphicPathVertexEdit()
  selectedGraphicVertexIndex.value = seg.segIndex + 1
  refreshHistory()
  status.value = 'Vertex inserted.'
}

function setGraphicPathMode(mode: GraphicPathMode): void {
  graphicPathMode.value = mode
  if (tool.value === 'graphic') {
    clearGraphicPathDraft()
    status.value = `${GRAPHIC_PATH_DRAW_HINT} Mode: ${mode}.`
  }
}

function refreshHistory(): void {
  canUndo.value = edits().canUndo
  canRedo.value = edits().canRedo
}

function onViewport(next: ViewportTransform): void {
  viewport.value = { x: next.x, y: next.y, zoom: next.zoom }
  refreshWireHoverFromClient()
}

/**
 * One stage-level wheel path (D5d.0-A-Fix1). Vue Flow's own zoom-on-scroll is off so overlay
 * hits (wires, labels, junctions) and empty pane space share the same cursor-centred zoom.
 * Capture + stop keeps a second handler from applying the same delta.
 */
function onStageWheel(event: WheelEvent): void {
  event.preventDefault()
  event.stopPropagation()
  const rect = stageEl.value?.getBoundingClientRect()
  if (!rect) return
  flowBridge.value?.applyWheelZoom(event, rect)
}

function clientPointToWorld(clientX: number, clientY: number): Point {
  const rect = stageEl.value?.getBoundingClientRect()
  return {
    x: (clientX - (rect?.left ?? 0) - viewport.value.x) / viewport.value.zoom,
    y: (clientY - (rect?.top ?? 0) - viewport.value.y) / viewport.value.zoom,
  }
}

/** P4a/P4b: grid-quantize a free point using active (or gesture-frozen) snap policy. */
function gridSnapPoint(point: Point): Point {
  const enabled = activeSnapEnabled()
  const spacing = activeSnapSpacing()
  return {
    x: snapValue(point.x, enabled, spacing),
    y: snapValue(point.y, enabled, spacing),
  }
}

/**
 * P4a: after connectivity hit-test, snap only free-space points.
 * Port / junction / segment / end hits keep exact anchors (connectivity wins).
 */
function snapFreeHit(hit: SnapHit): SnapHit {
  if (hit.kind !== 'free') return hit
  return { kind: 'free', point: gridSnapPoint(hit.point) }
}

/** Rubber-band target while drawing: exact connection hit, else grid-snapped free point. */
function wireHoverFromWorld(world: Point): Point {
  const hit = snapTarget(doc.value, world)
  if (hit.kind === 'free' || hit.kind === 'ambiguous') return gridSnapPoint(world)
  return { ...hit.point }
}

type FreeEndTarget = { point: Point; port: { portId: string; allow: boolean; reason: string } | null }

/** P4a / S5b.2: connectivity snap for ports; grid only for free space. */
function freeEndTargetAt(world: Point, dragState: FreeEndDrag): FreeEndTarget {
  const hit = snapTarget(doc.value, world)
  if (hit.kind === 'port') {
    const probe = probeConnectFreeEnd(doc.value, dragState.segmentId, dragState.which, hit)
    return {
      point: { ...hit.point },
      port: {
        portId: hit.portId,
        allow: probe.ok,
        reason: probe.ok ? '' : probe.reason,
      },
    }
  }
  const point = hit.kind === 'free' || hit.kind === 'ambiguous' ? gridSnapPoint(world) : { ...hit.point }
  return { point, port: null }
}

function refreshWireHoverFromClient(): void {
  if (!wireDraft.value || !lastPointerClient) return
  wireHover.value = wireHoverFromWorld(clientPointToWorld(lastPointerClient.x, lastPointerClient.y))
}

function beginViewPan(event: PointerEvent): void {
  event.preventDefault()
  event.stopPropagation()
  viewPan = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: viewport.value.x,
    originY: viewport.value.y,
    moved: false,
  }
  try {
    ;(event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
  } catch {
    // Window / element listeners still receive moves when capture is unavailable.
  }
}

function moveViewPan(event: PointerEvent): boolean {
  const current = viewPan
  if (!current || event.pointerId !== current.pointerId) return false
  const dx = event.clientX - current.startX
  const dy = event.clientY - current.startY
  if (!current.moved && Math.hypot(dx, dy) >= 2) {
    current.moved = true
    if (spaceHeld.value) spacePanMoved = true
  }
  const next = { x: current.originX + dx, y: current.originY + dy, zoom: viewport.value.zoom }
  viewport.value = next
  flowBridge.value?.setViewport(next)
  lastPointerClient = { x: event.clientX, y: event.clientY }
  refreshWireHoverFromClient()
  return true
}

function endViewPan(event?: PointerEvent): boolean {
  if (!viewPan) return false
  if (event && event.pointerId !== viewPan.pointerId) return false
  viewPan = null
  return true
}

function openDocument(next: DiagramDocument, message: string): void {
  project.value = null
  navigation.value = null
  clearTransactions()
  navPast.length = 0
  navFuture.length = 0
  viewMemory.clear()
  hierarchyOpenSelectionSnapshot = null
  sheetTabs.value = []
  expanded.value = []
  sheetSession.load(next)
  selected.value = new Set()
  clearStrokeSelection()
  selectedSegment.value = null
  mergeFrom.value = null
  preview.value = null
  editingSymbol.value = null
  updatePreview.value = null
  resetInteractionMode()
  refreshHistory()
  syncNav()
  status.value = message
}

function newDiagram(): void {
  openDocument(emptyDocument(), 'New diagram.')
}

function loadExample(): void {
  openDocument(sampleDocument(), 'Example loaded. The label stays on its segment.')
  fitToken.value += 1
}

function loadNetTest(): void {
  openDocument(netFixture(), 'Net test loaded.')
  fitToken.value += 1
}

function loadSymbols(): void {
  openDocument(symbolSheet(), 'Symbol sheet loaded. U1 and U2 are instances of Counter.')
  editingSymbol.value = 'sym_counter'
  fitToken.value += 1
}

function createSymbol(): void {
  let id = ''
  edits().execute((draft) => {
    id = defineSymbol(draft, {
      name: 'Symbol',
      width: 160,
      height: 120,
      ports: [],
      shapes: [{ kind: 'rect', x: 16, y: 16, width: 128, height: 88 }],
      categoryId: 'cat_user',
    })
  })
  editingSymbol.value = id
  refreshHistory()
  status.value = 'Symbol created. Draw it here, then place an instance on the sheet.'
}

function ensureLibrarySymbolDraftSession(): EditSession | null {
  const draft = librarySymbolDraft.value
  if (!draft) return null
  librarySymbolScratch = scratchDocumentForDraft(draft)
  librarySymbolDraftSession = new EditSession(
    () => librarySymbolScratch!,
    (next) => {
      librarySymbolScratch = next
      pullDraftFromScratch(draft, next)
    },
  )
  return librarySymbolDraftSession
}

function syncLibrarySymbolDraftFromScratch(): void {
  const draft = librarySymbolDraft.value
  const scratch = librarySymbolScratch
  if (!draft || !scratch) return
  pullDraftFromScratch(draft, scratch)
}

function runSymbol(apply: (draft: DiagramDocument) => void): void {
  if (librarySymbolDraft.value) {
    const session = librarySymbolDraftSession ?? ensureLibrarySymbolDraftSession()
    session?.execute(apply)
    syncLibrarySymbolDraftFromScratch()
    return
  }
  edits().execute(apply)
  refreshHistory()
}

function previewSymbol(apply: (draft: DiagramDocument) => void): void {
  if (librarySymbolDraft.value) {
    const session = librarySymbolDraftSession ?? ensureLibrarySymbolDraftSession()
    session?.preview(apply)
    syncLibrarySymbolDraftFromScratch()
    return
  }
  edits().preview(apply)
}

function commitSymbol(): void {
  if (librarySymbolDraft.value) {
    const session = librarySymbolDraftSession ?? ensureLibrarySymbolDraftSession()
    session?.commit()
    syncLibrarySymbolDraftFromScratch()
    return
  }
  edits().commit()
  refreshHistory()
}

function cancelSymbol(): void {
  if (librarySymbolDraft.value) {
    librarySymbolDraftSession?.cancel()
    return
  }
  edits().cancel()
  refreshHistory()
}

function symbolEditBegin(): void {
  if (librarySymbolDraft.value) {
    const session = librarySymbolDraftSession ?? ensureLibrarySymbolDraftSession()
    session?.begin()
    return
  }
  edits().begin()
}

function closeSymbolEditor(): void {
  librarySymbolDraftSession?.cancel()
  librarySymbolDraftSession = null
  librarySymbolScratch = null
  librarySymbolDraft.value = null
  editingSymbol.value = null
  status.value = 'Symbol editor closed.'
}

function placeSymbolInstance(): void {
  if (librarySymbolDraft.value) {
    status.value = 'Save to library first, then place the symbol from the palette.'
    return
  }
  const symbolId = editingSymbol.value
  if (!symbolId) return
  const count = doc.value.blocks.filter((block) => block.symbolId === symbolId).length
  let id = ''
  edits().execute((draft) => {
    id = instantiateSymbol(draft, symbolId, { x: 80 + count * 220, y: 80 + (count % 2) * 40 }, `U${count + 1}`) ?? ''
  })
  if (id) selected.value = new Set([id])
  refreshHistory()
  fitToken.value += 1
  status.value = 'Instance placed. It keeps its own port ids.'
}

function insideStage(client: Point): boolean {
  const rect = stageEl.value?.getBoundingClientRect()
  if (!rect) return false
  return client.x >= rect.left && client.x <= rect.right && client.y >= rect.top && client.y <= rect.bottom
}

function clientToWorldPoint(client: Point): Point {
  const rect = stageEl.value?.getBoundingClientRect()
  return {
    x: snapValue((client.x - (rect?.left ?? 0) - viewport.value.x) / viewport.value.zoom, activeSnapEnabled(), activeSnapSpacing()),
    y: snapValue((client.y - (rect?.top ?? 0) - viewport.value.y) / viewport.value.zoom, activeSnapEnabled(), activeSnapSpacing()),
  }
}

function nextSymbolSlot(): Point {
  const count = doc.value.blocks.length
  return {
    x: snapValue(80 + (count % 4) * 180, activeSnapEnabled(), activeSnapSpacing()),
    y: snapValue(80 + Math.floor(count / 4) * 140, activeSnapEnabled(), activeSnapSpacing()),
  }
}

function libraryFor(symbol: SymbolDefinition) {
  return (
    paletteLibraries.value.find((item) => item.id === symbol.libraryId) ??
    paletteLibraries.value.find((item) => item.symbols.some((entry) => entry.id === symbol.id))
  )
}

function placeFromPalette(
  symbol: SymbolDefinition,
  client: Point | null,
  options?: { asBackgroundFrame?: boolean },
): void {
  if (client && !insideStage(client)) {
    status.value = 'Drop the symbol on the sheet.'
    return
  }
  const library = libraryFor(symbol)
  const existing = doc.value.symbols.find((item) => item.id === symbol.id)
  if (existing) {
    const sameBody = sameSymbolBody(existing, symbol, doc.value.assets, library?.assets ?? [])
    const newerLibraryRevision = (symbol.revision ?? 1) > (existing.revision ?? 1)
    if (!sameBody) {
      status.value = `${symbol.name} is already in this document with different contents. The document was not changed.`
      return
    }
    if (newerLibraryRevision) {
      status.value = `${symbol.name} is already embedded at revision ${existing.revision ?? 1}. Revision ${symbol.revision ?? 1} was not placed automatically — update instances explicitly or place on a fresh sheet.`
      return
    }
  }
  const at = client ? clientToWorldPoint(client) : nextSymbolSlot()
  let id = ''
  const placement =
    options?.asBackgroundFrame && symbol.ports.length === 0
      ? { diagramRole: 'decorative' as const, renderLayer: 'background' as const }
      : undefined
  edits().execute((draft) => {
    const result = placeLibrarySymbol(draft, symbol, at, undefined, library?.assets ?? [], placement)
    if (result.ok) id = result.blockId
  })
  if (id) selected.value = new Set([id])
  refreshHistory()
  status.value = id
    ? placement
      ? `${symbol.name} placed as a background frame (Shift).`
      : `${symbol.name} placed. Its definition is stored in this document.`
    : 'The symbol was not placed.'
}

function stackTargets(): string[] {
  return [...selected.value]
}

function runStackOrder(op: StackOp): void {
  const ids = stackTargets()
  if (ids.length === 0) return
  let changed = false
  edits().execute((draft) => {
    for (const blockId of ids) {
      if (reorderBlockInLayer(draft, blockId, op)) changed = true
    }
  })
  if (changed) {
    refreshHistory()
    status.value = 'Stack order updated.'
  }
}

function commitBlockRenderLayer(event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const layer = (event.target as HTMLSelectElement).value as RenderLayer
  const current = block.renderLayer ?? 'normal'
  if (layer === current) return
  edits().execute((draft) => {
    setBlockRenderLayer(draft, block.id, layer)
  })
  refreshHistory()
  status.value = `Render layer: ${layer}.`
}

function commitBlockDiagramRole(event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const value = (event.target as HTMLSelectElement).value as 'functional' | 'decorative'
  const current = block.diagramRole === 'decorative' ? 'decorative' : 'functional'
  if (value === current) return
  let message = ''
  edits().execute((draft) => {
    const result = setBlockDiagramRole(draft, block.id, value)
    if (!result.ok) message = result.message
  })
  if (message) {
    status.value = message
    return
  }
  refreshHistory()
  status.value = value === 'decorative' ? 'Block role: decorative.' : 'Block role: functional.'
}

function commitGraphicPathsLocked(event: Event): void {
  const locked = (event.target as HTMLInputElement).checked
  runUniversalLockUnlock(locked)
}

function commitBlockLocked(event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const locked = (event.target as HTMLInputElement).checked
  if (Boolean(block.locked) === locked) return
  runUniversalLockUnlock(locked)
}

function editFromPalette(symbol: SymbolDefinition): void {
  const library = libraryFor(symbol)
  if (library?.builtin) {
    status.value = 'Built-in symbols cannot be edited in My Library.'
    return
  }
  librarySymbolDraft.value = librarySymbolEditDraft(symbol, library?.assets ?? [])
  librarySymbolDraftSession = null
  librarySymbolScratch = null
  editingSymbol.value = librarySymbolDraft.value.symbol.id
  status.value =
    'Editing a library draft. Changes apply only after Save to library. Instances on the sheet stay on their embedded revision.'
}

async function persistUserLibrary(): Promise<void> {
  try {
    await libraryStorage.save(userLibrary.value)
  } catch (error) {
    status.value = error instanceof Error ? error.message : 'The user library could not be saved to browser storage.'
  }
}

function copyToUserLibrary(symbol: SymbolDefinition): void {
  const copy = duplicateDefinition(symbol)
  copy.categoryId = 'cat_user'
  const result = saveSymbolToLibrary(userLibrary.value, copy, libraryFor(symbol)?.assets ?? doc.value.assets)
  libraryDiagnostics.value = result.ok ? [] : result.diagnostics
  if (!result.ok) {
    status.value = result.diagnostics[0]?.message ?? 'The copy was not saved.'
    return
  }
  void persistUserLibrary()
  status.value = `${copy.name} is in the user library. The original symbol was not changed.`
}

const librarySaveOpen = ref(false)
const librarySaveBlockId = ref<string | null>(null)
const librarySaveName = ref('')
const librarySaveCategoryId = ref('cat_user')
const librarySaveNewCategoryName = ref('')
const librarySavePortPolicy = ref<'instance' | 'shared'>('instance')

const librarySavePreviewSymbol = computed(() => {
  const blockId = librarySaveBlockId.value
  if (!blockId) return null
  const name = librarySaveName.value.trim() || 'Symbol'
  const categoryId =
    librarySaveCategoryId.value === '__new__'
      ? 'cat_user'
      : librarySaveCategoryId.value || userLibrary.value.categories[0]?.id || 'cat_user'
  const exported = exportBlockAsLibrarySymbol(doc.value, blockId, name, {
    portPolicy: librarySavePortPolicy.value,
    categoryId,
  })
  return exported.ok ? exported.symbol : null
})

const librarySavePreviewFace = computed(() => {
  const symbol = librarySavePreviewSymbol.value
  return symbol ? palettePreviewFromSymbol(symbol) : null
})

const librarySavePreviewPins = computed((): FacePin[] => {
  const symbol = librarySavePreviewSymbol.value
  if (!symbol) return []
  return symbol.ports.map((pin) => {
    const at = pinPoint(symbol.width, symbol.height, pin)
    return {
      id: pin.id,
      name: pin.name,
      side: pin.side,
      x: at.x,
      y: at.y,
      free: typeof pin.x === 'number' && typeof pin.y === 'number',
      guided: false,
    }
  })
})

function resolveLibrarySaveCategoryId(): string {
  if (librarySaveCategoryId.value !== '__new__') {
    return librarySaveCategoryId.value || userLibrary.value.categories[0]?.id || 'cat_user'
  }
  const name = librarySaveNewCategoryName.value.trim()
  if (!name) return 'cat_user'
  const existing = userLibrary.value.categories.find((item) => item.name.toLowerCase() === name.toLowerCase())
  if (existing) return existing.id
  const id = createId('cat')
  userLibrary.value.categories.push({ id, name })
  return id
}

function openSaveBlockAsLibraryDialog(): void {
  const block = oneBlock.value
  if (!block?.symbolId) {
    status.value = 'Only a symbol block can be saved to the library.'
    return
  }
  if (block.componentId) {
    status.value = 'Component instances cannot be saved as library symbols in L1a.'
    return
  }
  librarySaveBlockId.value = block.id
  librarySaveName.value = defaultSymbolNameFromBlock(block)
  librarySaveCategoryId.value = 'cat_user'
  librarySaveNewCategoryName.value = ''
  librarySavePortPolicy.value = 'instance'
  librarySaveOpen.value = true
}

function cancelLibrarySaveDialog(): void {
  librarySaveOpen.value = false
  librarySaveBlockId.value = null
}

function confirmSaveBlockAsLibrarySymbol(): void {
  const blockId = librarySaveBlockId.value
  const name = librarySaveName.value.trim()
  if (!blockId || !name) {
    status.value = 'A symbol name is required.'
    return
  }
  const categoryId = resolveLibrarySaveCategoryId()
  const exported = exportBlockAsLibrarySymbol(doc.value, blockId, name, {
    portPolicy: librarySavePortPolicy.value,
    categoryId,
  })
  if (!exported.ok) {
    status.value = exported.reason
    return
  }
  exported.symbol.categoryId = categoryId
  const result = saveSymbolToLibrary(userLibrary.value, exported.symbol, doc.value.assets)
  libraryDiagnostics.value = result.ok ? [] : result.diagnostics
  if (!result.ok) {
    status.value = result.diagnostics[0]?.message ?? 'The symbol was not saved.'
    return
  }
  void persistUserLibrary()
  cancelLibrarySaveDialog()
  status.value = `“${exported.symbol.name}” was saved to My Library. This diagram is unchanged.`
}

function saveSelectedBlockAsLibrarySymbol(): void {
  openSaveBlockAsLibraryDialog()
}

function removeFromUserLibrary(symbolId: string): void {
  const removed = removeLibrarySymbol(userLibrary.value, symbolId)
  if (!removed) {
    status.value = 'A built-in symbol cannot be deleted.'
    return
  }
  void persistUserLibrary()
  status.value = 'Removed from the user library. Documents that already contain it are unchanged.'
}

function saveOpenSymbol(): void {
  const draft = librarySymbolDraft.value
  const symbol = draft?.symbol ?? activeSymbol.value
  if (!symbol) return
  const sourceAssets = draft?.assets ?? doc.value.assets
  const inUserLibrary = userLibrary.value.symbols.some((item) => item.id === symbol.id)
  const result = inUserLibrary
    ? publishSymbolRevision(userLibrary.value, symbol, sourceAssets)
    : saveSymbolToLibrary(userLibrary.value, symbol, sourceAssets)
  libraryDiagnostics.value = result.ok ? [] : result.diagnostics
  if (!result.ok) {
    status.value = result.diagnostics[0]?.message ?? 'The symbol was not saved.'
    return
  }
  void persistUserLibrary()
  if (draft) draft.dirty = false
  status.value = inUserLibrary
    ? `Published revision ${'revision' in result ? result.revision : 1}. Diagrams that already copied it are not changed.`
    : 'Saved in the user library. Diagrams that already copied it are not changed.'
}

function duplicateOpenSymbol(): void {
  const symbol = activeSymbol.value
  if (!symbol) return
  let id = ''
  edits().execute((draft) => {
    const copy = duplicateDefinition(symbol)
    draft.symbols.push(copy)
    id = copy.id
  })
  editingSymbol.value = id
  refreshHistory()
  status.value = 'Duplicated. The new symbol has its own id and its own pin ids.'
}

function exportUserLibrary(): void {
  download('lib_user.json', serializeLibrary(userLibrary.value))
  status.value = 'User library exported.'
}

function requestLibraryImport(): void {
  libraryFile.value?.click()
}

async function onLibraryFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const incoming = parseLibrary(await file.text())
    const audited = auditAssets(incoming.assets ?? [])
    if (!audited.ok) {
      status.value = audited.message
      return
    }
    libraryDiagnostics.value = mergeLibrary(userLibrary.value, incoming)
    await persistUserLibrary()
    status.value = libraryDiagnostics.value.length === 0 ? 'Library imported.' : 'Import finished with a diagnosis. Nothing was overwritten.'
  } catch (error) {
    status.value = error instanceof Error ? error.message : 'Could not import the library.'
  }
}

function focusedSymbol(): SymbolDefinition | null {
  if (editingSymbol.value) return doc.value.symbols.find((item) => item.id === editingSymbol.value) ?? null
  const block = selected.value.size === 1 ? doc.value.blocks.find((item) => selected.value.has(item.id)) : null
  if (!block?.symbolId) return null
  return doc.value.symbols.find((item) => item.id === block.symbolId) ?? null
}

function facePins(symbol: SymbolDefinition): FacePin[] {
  return symbol.ports.map((pin) => {
    const guided = isGuidedPin(pin)
    const at = guided
      ? guidedPinPoint(symbol, pin, symbol.width, symbol.height) ?? pinPoint(symbol.width, symbol.height, pin)
      : pinPoint(symbol.width, symbol.height, pin)
    const label = guided ? guidedPortLabelPlacement(symbol, pin, symbol.width, symbol.height, pin.name, pin.u) : null
    return {
      id: pin.id,
      name: pin.name,
      side: pin.side,
      x: at.x,
      y: at.y,
      free: typeof pin.x === 'number' && typeof pin.y === 'number',
      guided,
      labelX: label?.x,
      labelY: label?.y,
    }
  })
}

function faceLeads(symbol: SymbolDefinition) {
  return symbol.ports
    .map((pin) => radialLeadSegment(symbol, pin, symbol.width, symbol.height))
    .filter((lead): lead is NonNullable<typeof lead> => lead !== null)
}

const currentUpdateSymbol = computed(() => doc.value.symbols.find((item) => item.id === updatePreview.value?.symbolId) ?? null)
const previewLibrarySymbol = computed(() => {
  const current = currentUpdateSymbol.value
  if (!current) return null
  return libraryFor(current)?.symbols.find((item) => item.id === current.id) ?? null
})
const previewLibraryAssets = computed(() => {
  const current = currentUpdateSymbol.value
  return current ? (libraryFor(current)?.assets ?? []) : []
})

function compareWithLibrary(): void {
  const symbol = focusedSymbol()
  if (!symbol) {
    status.value = 'Open a symbol or select one instance.'
    return
  }
  const library = libraryFor(symbol)
  const incoming = library?.symbols.find((item) => item.id === symbol.id)
  if (!library || !incoming) {
    updatePreview.value = null
    status.value = 'This symbol is not in a loaded library.'
    return
  }
  const prepared = prepareSymbolUpdate(doc.value, symbol.id, incoming, library.assets ?? [])
  if (!prepared.ok) {
    updatePreview.value = null
    status.value = prepared.message
    return
  }
  updatePreview.value = prepared.preview
  status.value =
    prepared.preview.changes.length === 0
      ? 'The library copy matches this document. Nothing was written.'
      : 'Review the library changes. Nothing has been written.'
}

function cancelUpdate(): void {
  updatePreview.value = null
  status.value = 'Update cancelled. The document was not changed.'
}

function confirmUpdate(): void {
  const symbol = focusedSymbol()
  if (!symbol || !updatePreview.value) return
  const library = libraryFor(symbol)
  const incoming = library?.symbols.find((item) => item.id === symbol.id)
  if (!library || !incoming) {
    status.value = 'The library symbol is no longer available.'
    return
  }
  const prepared = prepareSymbolUpdate(doc.value, symbol.id, incoming, library.assets ?? [])
  if (!prepared.ok) {
    status.value = prepared.message
    return
  }
  edits().execute((draft) => {
    commitSymbolUpdate(draft, prepared.prepared)
  })
  updatePreview.value = null
  refreshHistory()
  status.value = `Updated ${prepared.preview.instanceIds.length} instances. Connections keep their port ids.`
}

function publishOpenSymbol(): void {
  const draft = librarySymbolDraft.value
  const symbol = draft?.symbol ?? doc.value.symbols.find((item) => item.id === editingSymbol.value)
  if (!symbol) return
  const result = publishSymbolRevision(userLibrary.value, symbol, draft?.assets ?? doc.value.assets)
  libraryDiagnostics.value = result.ok ? [] : result.diagnostics
  if (!result.ok) {
    status.value = result.diagnostics[0]?.message ?? 'The revision was not published.'
    return
  }
  void persistUserLibrary()
  status.value = `Published revision ${result.revision}. Diagrams that already copied it are not changed.`
}

function separateInstance(): void {
  const block = selected.value.size === 1 ? doc.value.blocks.find((item) => selected.value.has(item.id)) : null
  if (!block?.symbolId || !doc.value.symbols.some((item) => item.id === block.symbolId)) {
    status.value = 'Select one symbol instance.'
    return
  }
  edits().execute((draft) => {
    detachInstance(draft, block.id)
  })
  refreshHistory()
  status.value = 'This instance has its own definition. The other instances were not changed.'
}

function replacementPorts(instanceId: string, portId: string) {
  const block = doc.value.blocks.find((item) => item.id === instanceId)
  const symbol = doc.value.symbols.find((item) => item.id === block?.symbolId)
  const pins = new Set(symbol?.ports.map((pin) => pin.id) ?? [])
  return doc.value.ports.filter((port) => port.blockId === instanceId && port.id !== portId && port.symbolPortId && pins.has(port.symbolPortId))
}

function chooseRebind(portId: string, event: Event): void {
  rebindChoice.value[portId] = (event.target as HTMLSelectElement).value
}

function leaveConflict(): void {
  status.value = 'The wire stays on the removed pin and remains visible as a diagnosis.'
}

function assignConflict(portId: string): void {
  const target = rebindChoice.value[portId]
  if (!target) {
    status.value = 'Choose the port that should take this wire.'
    return
  }
  const trial = rebindPort(parseDocument(serialize(doc.value)), portId, target)
  if (!trial.ok) {
    status.value = trial.message
    return
  }
  const names = trial.nets.map((net) => net.name).join(', ')
  edits().execute((draft) => {
    rebindPort(draft, portId, target)
  })
  refreshHistory()
  status.value = `Assigned the wire. Affected nets: ${names}.`
}

function removeConflict(portId: string): void {
  const trial = dropPortWires(parseDocument(serialize(doc.value)), portId)
  if (trial.length === 0) {
    status.value = 'That port has no wire.'
    return
  }
  edits().execute((draft) => {
    dropPortWires(draft, portId)
  })
  refreshHistory()
  status.value = 'The wire was removed. A broken net keeps the D2 split rule.'
}

function loadAcceptance(): void {
  openDocument(acceptanceSheet(), 'Acceptance sheet. It stays as stored until you update a symbol.')
}

function loadBench(): void {
  const started = performance.now()
  const sheet = benchSheet()
  openDocument(sheet, `Bench sheet loaded in ${Math.round(performance.now() - started)} ms.`)
}

/** Developer-only opener for D5d.0-A synthetic sheets. Not the Benchmark Center. */
function openSyntheticBenchDialog(): void {
  benchGenOpen.value = true
}

function resetSyntheticBenchForm(): void {
  benchGenTopology.value = 'C'
  benchGenBlocks.value = 50
  benchGenSeed.value = 1
  benchGenGeometry.value = 'simple'
  benchGenWiring.value = 'stubs'
}

function dismissSyntheticBenchDialog(): void {
  benchGenOpen.value = false
}

function generateSyntheticBench(): void {
  const topology = benchGenTopology.value
  const blocks = benchGenBlocks.value
  const seed = Number(benchGenSeed.value)
  const geometry = benchGenGeometry.value
  const wiring = benchGenWiring.value
  if (!BENCHGEN_SIZES.includes(blocks)) {
    status.value = `Unsupported size. Use ${BENCHGEN_SIZES.join(', ')}.`
    return
  }
  if (!Number.isInteger(seed) || seed < 0) {
    status.value = 'Seed must be a non-negative integer.'
    return
  }
  try {
    const started = performance.now()
    const result = generateBenchDocument({ topology, blocks, seed, geometry, wiring })
    benchGenOpen.value = false
    // Install as a project root so hierarchy / Open as stay available (openDocument would clear the project).
    openInstalled(
      createProject(`Synthetic ${topology}/${blocks}`, result.doc),
      `Synthetic ${topology}/${blocks} seed=${seed} ${geometry} ${wiring} · seg=${result.actual.segments} nets=${result.actual.nets} · hash ${result.hash.slice(0, 12)}… · ${Math.round(performance.now() - started)} ms · project ready for Open as`,
    )
  } catch (error) {
    status.value = error instanceof Error ? error.message : 'Synthetic bench failed.'
  }
}

function clearUiGestureState(): void {
  symbolEditor.value?.cancelDraft()
  symbolEditor.value?.abandonGesture()
  if (wireDraft.value) clearWireDraft()
  if (graphicPathDraft.value) clearGraphicPathDraft()
  stopMixedBodyGestures()
  stopGraphicPathGestures()
  mergeFrom.value = null
  preview.value = null
  drawing.value = null
  marquee.value = null
  stopResizeListeners()
  stopPortListeners()
  if (resizeDrag) resizeDrag.cancelled = true
  if (portDrag) portDrag.cancelled = true
  if (drag) drag.cancelled = true
  if (labelDrag) labelDrag.cancelled = true
  if (displayTextDrag) displayTextDrag.cancelled = true
  if (nameDrag) nameDrag.cancelled = true
  portPreview.value = null
  freeEndSnapPort.value = null
  resizing.value = false
  resizeDrag = null
  portDrag = null
  portDragPortId.value = null
  drag = null
  bendDrag = null
  spanDrag = null
  freeEndDrag = null
  junctionDrag = null
  labelDrag = null
  displayTextDrag = null
  nameDrag = null
  gestureSnap = null
  stopLabelListeners()
  stopDisplayTextListeners()
  stopNameListeners()
}

/**
 * Cancel an open document gesture and clear UI drag state (D5b.4).
 * Idempotent against late pointer events after the first close.
 */
function cancelActiveDocumentGesture(message?: string): boolean {
  const wasGesturing = edits().isGesturing
  const hadUi = Boolean(
    resizeDrag ||
      portDrag ||
      drag ||
      bendDrag ||
      spanDrag ||
      freeEndDrag ||
      junctionDrag ||
      labelDrag ||
      displayTextDrag ||
      nameDrag ||
      wireDraft.value ||
      graphicPathDraft.value ||
      graphicPathBodyDrag ||
      graphicPathVertexDrag ||
      graphicPathResizeDrag ||
      strokeBodyDrag ||
      strokeResizeDrag ||
      mixedBodyDrag ||
      drawing.value,
  )
  if (!wasGesturing && !hadUi && !gestureLatch.isClosing) {
    clearUiGestureState()
    return false
  }
  gestureLatch.tryBeginClose()
  if (wasGesturing) edits().cancel()
  clearUiGestureState()
  refreshHistory()
  if (message) status.value = message
  return wasGesturing || hadUi
}

/** @deprecated name kept for call sites — cancels without a status message. */
function releaseGesture(): void {
  cancelActiveDocumentGesture()
}

/** Sheet-local baseline for block drag, resize, and port drag (OPT-2.1 / OPT-2.2). */
function beginSheetLocalDocumentGesture(label: string = 'Gesture'): boolean {
  gestureLatch.reset()
  gestureSnap = { enabled: prefs.value.snapEnabled, spacing: prefs.value.snapSpacing }
  c2eMark('gesture-start')
  const manager = ensureProjectTransactions()
  if (project.value && manager) {
    const sheetId = activeSheetId()
    const sheetLocalOpts = { activeDocumentId: sheetId, previewRestore: 'sheet-local' as const }
    let result = manager.begin(label, sheetLocalOpts)
    if (!result.ok && result.message === 'A gesture is already open.') {
      manager.cancel()
      rebindAfterProject()
      result = manager.begin(label, sheetLocalOpts)
    }
    if (!result.ok) {
      manager.cancel()
      rebindAfterProject()
      result = manager.begin(label)
    }
    return result.ok
  }
  edits().begin(label)
  return edits().isGesturing
}

/** Full-project baseline for gestures that may touch project-level state (wires, labels, etc.). */
function beginDocumentGesture(): void {
  gestureLatch.reset()
  gestureSnap = { enabled: prefs.value.snapEnabled, spacing: prefs.value.snapSpacing }
  c2eMark('gesture-start')
  edits().begin()
}

/** Closes the open gesture once. Returns whether a history entry was recorded (project mode). */
function commitDocumentGesture(finalize?: (draft: DiagramDocument) => void): boolean {
  if (gestureLatch.isClosing || !edits().isGesturing) {
    clearUiGestureState()
    return false
  }
  gestureLatch.tryBeginClose()
  const out = (edits() as EditSession & { commit: (fn?: (draft: DiagramDocument) => void) => boolean | void }).commit(finalize)
  c2eMark('commit-complete')
  clearUiGestureState()
  refreshHistory()
  return typeof out === 'boolean' ? out : true
}

function rememberView(): void {
  const location = navigation.value
  if (!project.value || !location) return
  viewMemory.set(viewMemoryKeyForLocation(location), {
    viewport: { x: viewport.value.x, y: viewport.value.y, zoom: viewport.value.zoom },
    selection: normalizeRefs(canonicalSelection.value),
  })
}

function stashViewMemoryForHierarchyOpen(location: HierarchyLocation): void {
  if (!hierarchyOpenSelectionSnapshot?.length) {
    hierarchyOpenSelectionSnapshot = null
    return
  }
  viewMemory.set(viewMemoryKeyForLocation(location), {
    viewport: { x: viewport.value.x, y: viewport.value.y, zoom: viewport.value.zoom },
    selection: hierarchyOpenSelectionSnapshot,
  })
  hierarchyOpenSelectionSnapshot = null
}

/** Frame the viewport to diagram content (blocks, wires, artwork, graphic paths, ink). */
function fitContentViewport(): void {
  const bounds = contentBounds(doc.value)
  frame.value = {
    mode: 'fit',
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    zoom: 1,
    token: (frame.value?.token ?? 0) + 1,
  }
}

function reveal(location: HierarchyLocation): void {
  const keys = new Set(expanded.value)
  for (let index = 1; index < location.steps.length; index += 1) {
    keys.add(location.steps.slice(0, index).map((step) => step.blockId).join('/'))
  }
  expanded.value = [...keys]
}

function resetSheetTabsForLocation(location: HierarchyLocation): void {
  const current = project.value
  if (!current) {
    sheetTabs.value = []
    return
  }
  sheetTabs.value = initialSheetTabs(current, location)
}

function syncSheetTabFromLocation(location: HierarchyLocation): void {
  const current = project.value
  if (!current) {
    sheetTabs.value = []
    return
  }
  sheetTabs.value = ensureOpenSheetTab(sheetTabs.value, current, location)
}

function activateSheetTab(key: string): void {
  const current = project.value
  if (!current || key === activeSheetTabKey.value) return
  const tab = sheetTabs.value.find((item) => item.key === key)
  if (!tab) return
  showLocation(locationForSheetTab(current, tab), false)
}

function closeSheetTab(key: string, event?: MouseEvent): void {
  event?.stopPropagation()
  const closedIndex = sheetTabs.value.findIndex((tab) => tab.key === key)
  const outcome = closeSheetTabModel(sheetTabs.value, key)
  if (!outcome.closed) {
    if (outcome.reason === 'last-tab') status.value = 'Keep at least one sheet tab open.'
    return
  }
  viewMemory.delete(key)
  sheetTabs.value = outcome.tabs
  if (activeSheetTabKey.value === key) {
    const next = pickTabAfterClose(outcome.tabs, closedIndex)
    activateSheetTab(next.key)
  }
}

function showLocation(next: HierarchyLocation, record: boolean, remember = true): void {
  const current = project.value
  if (!current) return
  const prior = navigation.value
  cancelActiveDocumentGesture()
  clearAppearanceLiveOpacityPreviews()
  if (remember) rememberView()
  const resolved = resolveLocation(current, next.steps)
  const location = resolved.location
  const sheet = documentById(current, location.documentId)
  if (!sheet) {
    status.value = 'The diagram is not in the project.'
    return
  }
  if (record && navigation.value) {
    navPast.push(navigation.value)
    navFuture.length = 0
  }
  navigation.value = location
  reveal(location)
  clearScopedDiagramPresentation()
  doc.value = sheet
  const memory = viewMemory.get(viewMemoryKeyForLocation(location))
  if (memory) {
    universalSelection.setCanonical(memory.selection)
    universalSelection.pruneForSheet(sheet)
  } else {
    universalSelection.clearCanonical()
  }
  selectedPort.value = null
  portPreview.value = null
  selectedSegment.value = null
  normalizeGraphicPathSelection(sheet)
  normalizeStrokeSelection(sheet)
  editingSymbol.value = null
  updatePreview.value = null
  refreshHistory()
  const bounds = contentBounds(sheet)
  frame.value = memory
    ? { mode: 'set', x: memory.viewport.x, y: memory.viewport.y, width: bounds.width, height: bounds.height, zoom: memory.viewport.zoom, token: (frame.value?.token ?? 0) + 1 }
    : { mode: 'fit', x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, zoom: 1, token: (frame.value?.token ?? 0) + 1 }
  syncNav()
  syncSheetTabFromLocation(location)
  if (resolved.message) status.value = resolved.message
}

function clearScopedDiagramPresentation(): void {
  resetScopedPresentation(scopedPresentationBuckets)
  if (typeof document !== 'undefined') delete document.body.dataset.scopedPresentation
}

function ensureScopedPresentationCaptured(): void {
  if (scopedPresentationActive.value) return
  const capture0 = performance.now()
  const nodes = timePreviewAttributionPhase('presentation.capture.evalFlowNodes', () => flowNodesFull.value)
  const wiresBuilt = timePreviewAttributionPhase('presentation.capture.evalWires', () => wiresFull.value)
  const labelsBuilt = timePreviewAttributionPhase('presentation.capture.evalLabels', () => labelsFull.value)
  timePreviewAttributionPhase('presentation.capture.clone', () => {
    captureScopedPresentationFromFull(scopedPresentationBuckets, nodes, wiresBuilt, labelsBuilt)
  })
  recordPresentationCacheCapture()
  recordPreviewAttributionPhase('presentation.capture', performance.now() - capture0)
  if (typeof document !== 'undefined') document.body.dataset.scopedPresentation = '1'
}

function publishBlockPlacementPresentationPreview(moved: ReadonlySet<string>): void {
  const live = project.value
  const sheetId = activeSheetId()
  if (live && sheetId) {
    const sheet = documentById(live, sheetId)
    if (sheet) doc.value = sheet
  }
  ensureScopedPresentationCaptured()
  publishScopedBlockPlacementPreview(scopedPresentationBuckets, presentationContext(), moved)
  recordSkippedFullRebindOnPreview()
  refreshHistory()
}

function rebindAfterProject(): void {
  clearScopedDiagramPresentation()
  recordRebindAfterProject()
  const current = project.value
  const location = navigation.value
  if (!current || !location) {
    refreshHistory()
    return
  }
  const resolved = resolveLocation(current, location.steps)
  navigation.value = resolved.location
  reveal(resolved.location)
  const sheetId = resolved.location.documentId
  const sheet =
    documentById(current, sheetId) ??
    documentById(current, current.rootDocumentId)
  if (sheet) doc.value = sheet
  if (interfaceFocus.value && !current.components.some((item) => item.id === interfaceFocus.value)) interfaceFocus.value = null
  selectedPort.value = selectedPort.value && sheet?.ports.some((port) => port.id === selectedPort.value) ? selectedPort.value : null
  selectedSegment.value = selectedSegment.value && sheet?.segments.some((segment) => segment.id === selectedSegment.value) ? selectedSegment.value : null
  normalizeGraphicPathSelection(sheet ?? doc.value)
  normalizeStrokeSelection(sheet ?? doc.value)
  if (sheet) universalSelection.pruneForSheet(sheet)
  refreshHistory()
  syncNav()
  if (resolved.message) status.value = resolved.message
}

function applyProject<T>(make: (current: DiagramProject) => ProjectResult<T>, done: (value: T) => string, label = 'Project change'): void {
  const manager = transactions
  if (!project.value || !manager) return
  releaseGesture()
  const result = manager.transact(label, (current) => {
    const outcome = make(current)
    if (!outcome.ok) return { ok: false as const, message: outcome.message }
    return { ok: true as const, project: outcome.project, value: outcome.value }
  })
  if (!result.ok) {
    status.value = result.message
    refreshHistory()
    return
  }
  rebindAfterProject()
  syncTabsAfterProjectChange()
  status.value = done(result.value)
}

function refreshAllSheetTabLabels(): void {
  const current = project.value
  if (!current) return
  for (const tab of sheetTabs.value) {
    const location = resolveLocation(current, tab.steps).location
    tab.label = sheetTabLabelForDocument(current, location)
  }
}

function syncTabsAfterProjectChange(): void {
  const current = project.value
  const location = navigation.value
  if (!current || !location) return
  syncSheetTabFromLocation(location)
  refreshAllSheetTabLabels()
}

function tryOpenInstanceDiagram(blockId: string): void {
  const current = project.value
  const location = navigation.value
  if (!current || !location) return
  const move = descend(current, location, blockId)
  if (move.kind === 'ok') showLocation(move.location, true)
}

function openMakeUniqueDialog(blockId: string): void {
  const current = project.value
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!current || !block?.componentId) return
  const component = componentById(current, block.componentId)
  const base = component?.name ?? block.name
  makeUniqueDialog.value = { blockId, name: `${base}_copy` }
  contextMenu.value = null
}

function confirmMakeUnique(): void {
  const dialog = makeUniqueDialog.value
  if (!dialog) return
  const block = doc.value.blocks.find((item) => item.id === dialog.blockId)
  if (!block) return
  const sheetId = doc.value.id
  const chosenName = dialog.name.trim()
  makeUniqueDialog.value = null
  const manager = transactions
  if (!project.value || !manager) return
  releaseGesture()
  const result = manager.transact('Make unique', (current) => {
    const unique = makeUnique(current, sheetId, block.id)
    if (!unique.ok) return { ok: false as const, message: unique.message }
    if (!chosenName) return { ok: true as const, project: unique.project, value: unique.value }
    const renamed = renameComponent(unique.project, unique.value.componentId, chosenName)
    if (!renamed.ok) return { ok: false as const, message: renamed.message }
    return { ok: true as const, project: renamed.project, value: unique.value }
  })
  if (!result.ok) {
    status.value = result.message
    refreshHistory()
    return
  }
  rebindAfterProject()
  syncTabsAfterProjectChange()
  interfaceFocus.value = result.value.componentId
  const copy = project.value?.components.find((item) => item.id === result.value.componentId)
  if (copy) componentName.value = copy.name
  selected.value = new Set([block.id])
  tryOpenInstanceDiagram(block.id)
  status.value = `${block.name} now references ${copy?.name ?? 'its own definition'}. Other instances keep the original.`
}

function blockSupportsFlatten(blockId: string): boolean {
  const block = doc.value.blocks.find((item) => item.id === blockId)
  const current = project.value
  if (!block?.componentId || !current) return false
  const component = current.components.find((item) => item.id === block.componentId)
  return Boolean(component && component.implementation.kind === 'diagram')
}

function blockSupportsMakeUnique(blockId: string): boolean {
  const block = doc.value.blocks.find((item) => item.id === blockId)
  const current = project.value
  if (!block?.componentId || !current) return false
  return instancesOf(current, block.componentId).length >= 2
}

function proposeFlattenForBlock(blockId: string): void {
  selected.value = new Set([blockId])
  contextMenu.value = null
  proposeFlatten()
}

function openInstalled(created: DiagramProject, message: string): void {
  const root = documentById(created, created.rootDocumentId)
  if (!root) {
    status.value = 'The project has no root diagram.'
    return
  }
  bindTransactions(created)
  navPast.length = 0
  navFuture.length = 0
  viewMemory.clear()
  hierarchyOpenSelectionSnapshot = null
  expanded.value = []
  interfaceFocus.value = null
  extractPlan.value = null
  expandPlan.value = null
  closeOpenAs()
  navigation.value = rootLocation(created)
  universalSelection.clearCanonical()
  selectedPort.value = null
  selectedSegment.value = null
  editingSymbol.value = null
  resetInteractionMode()
  rebindAfterProject()
  refreshHistory()
  const bounds = contentBounds(doc.value)
  frame.value = { mode: 'fit', x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, zoom: 1, token: (frame.value?.token ?? 0) + 1 }
  syncNav()
  resetSheetTabsForLocation(rootLocation(created))
  status.value = message
}

function newDesign(): void {
  openInstalled(createProject('Design'), 'New project. The root sheet is empty.')
}

function loadDigital(): void {
  openInstalled(digitalProject(), 'Digital System. Double-click Datapath, then U1, then Stage.')
}

function loadSignal(): void {
  openInstalled(signalProject(), 'Signal Processing. Meters are SVG. Scope is a bitmap. Double-click Channel.')
}

function loadGeneral(): void {
  openInstalled(generalProject(), 'General diagram. Flowchart, text, pictures, a group, and ink.')
}

function createAbstract(): void {
  const name = componentName.value.trim() || 'Component'
  applyProject(
    (current) => addComponent(current, { name, ports: [], implementation: { kind: 'none' } }),
    (value) => {
      interfaceFocus.value = value.componentId
      return `${name} has no implementation yet.`
    },
  )
}

function placeFocused(): void {
  const component = focusedComponent.value
  if (!component) return
  const sheetId = doc.value.id
  const count = doc.value.blocks.length
  const at = { x: 80 + (count % 3) * 220, y: 80 + Math.floor(count / 3) * 160 }
  applyProject(
    (current) => instantiateComponent(current, sheetId, component.id, at, component.name),
    () => `${component.name} placed on this sheet.`,
  )
}

function addLogicalPort(): void {
  const component = focusedComponent.value
  if (!component) return
  const name = interfaceName.value.trim()
  const side = interfaceSide.value
  applyProject(
    (current) => addInterfacePort(current, component.id, name, side),
    () => `Port ${name} was added to every instance of ${component.name}.`,
  )
}

function renameLogical(interfacePortId: string, event: Event): void {
  const component = focusedComponent.value
  if (!component) return
  const name = (event.target as HTMLInputElement).value
  applyProject(
    (current) => renameInterfacePort(current, component.id, interfacePortId, name),
    () => `Port renamed to ${name}. Connections were kept.`,
  )
}

function removeLogical(interfacePortId: string): void {
  const component = focusedComponent.value
  if (!component) return
  applyProject(
    (current) => removeInterfacePort(current, component.id, interfacePortId),
    () => 'Logical port removed.',
  )
}

function shiftLogical(interfacePortId: string, delta: -1 | 1): void {
  const component = focusedComponent.value
  if (!component) return
  applyProject(
    (current) => moveInterfacePort(current, component.id, interfacePortId, delta),
    () => 'Port order updated.',
  )
}

function bindLogical(interfacePortId: string, event: Event): void {
  const component = focusedComponent.value
  if (!component) return
  const symbolPortId = (event.target as HTMLSelectElement).value
  applyProject(
    (current) => bindInterfacePort(current, component.id, interfacePortId, symbolPortId || null),
    () => (symbolPortId ? 'Bound by pin id.' : 'Binding cleared. The wire was kept.'),
  )
}

function pinLogical(interfacePortId: string): void {
  const component = focusedComponent.value
  if (!component) return
  applyProject(
    (current) => addBoundPin(current, component.id, interfacePortId, interfaceSide.value),
    () => 'Symbol pin added and bound by id.',
  )
}

function makeImplementation(): void {
  const component = focusedComponent.value
  if (!component) return
  applyProject(
    (current) => createImplementation(current, component.id),
    () => `${component.name} has an empty diagram. Double-click an instance to open it.`,
  )
}

function focusComponent(id: string): void {
  interfaceFocus.value = id
  const item = project.value?.components.find((component) => component.id === id)
  if (item) componentName.value = item.name
  extractPlan.value = null
  expandPlan.value = null
}

function renameFocused(): void {
  const component = focusedComponent.value
  if (!component) return
  const name = componentName.value.trim()
  applyProject(
    (current) => renameComponent(current, component.id, name),
    () => `${name} renamed. Instances keep their own names.`,
    'Rename component',
  )
}

function beginRenameComponentFromInstance(): void {
  const component = selectedBlockComponent.value
  if (!component) return
  renameComponentDraft.value = component.name
  renameComponentFromInstance.value = true
  interfaceFocus.value = component.id
}

function cancelRenameComponentFromInstance(): void {
  renameComponentFromInstance.value = false
}

function confirmRenameComponentFromInstance(): void {
  const component = selectedBlockComponent.value
  if (!component) return
  const name = renameComponentDraft.value.trim()
  if (!name) return
  applyProject(
    (current) => renameComponent(current, component.id, name),
    () => {
      renameComponentFromInstance.value = false
      const count = project.value ? instancesOf(project.value, component.id).length : 0
      return count > 1
        ? `${name} renamed. ${count} instances on this project share this definition.`
        : `${name} renamed. Instance names were not changed.`
    },
    'Rename component',
  )
}

function openSelectedImplementation(): void {
  const block = oneBlock.value
  if (!block) return
  tryOpenInstanceDiagram(block.id)
}

function duplicateFocused(): void {
  const component = focusedComponent.value
  if (!component) return
  applyProject(
    (current) => duplicateComponent(current, component.id),
    (value) => {
      interfaceFocus.value = value.componentId
      const copy = project.value?.components.find((item) => item.id === value.componentId)
      if (copy) componentName.value = copy.name
      return `${component.name} was copied with its diagram. Instances of the original were not moved.`
    },
  )
}

function deleteFocused(): void {
  const component = focusedComponent.value
  if (!component) return
  applyProject(
    (current) => removeComponent(current, component.id),
    () => `${component.name} and its unused diagram were removed.`,
  )
}

function proposeMakeHierarchy(): void {
  const current = project.value
  if (!current) return
  const preview = previewExtract(current, doc.value.id, [...selected.value])
  extractPlan.value = preview
  expandPlan.value = null
  if (preview.ok && !componentName.value.trim()) componentName.value = 'Subsystem'
  status.value = preview.ok
    ? `Make Hierarchy would add ${preview.ports.length} interface port(s). Nothing has changed yet.`
    : preview.message
}

function confirmMakeHierarchy(): void {
  const plan = extractPlan.value
  if (!plan?.ok) return
  const name = componentName.value.trim() || 'Subsystem'
  const ids = [...plan.blockIds]
  const sheetId = doc.value.id
  applyProject(
    (current) => extractComponent(current, sheetId, ids, name),
    (value) => {
      extractPlan.value = null
      interfaceFocus.value = value.componentId
      selected.value = new Set([value.blockId])
      tryOpenInstanceDiagram(value.blockId)
      return `${name} replaces the selection. Double-click the instance any time to open its diagram.`
    },
    'Make Hierarchy',
  )
}

function proposeFlatten(): void {
  const block = expandTarget.value
  const current = project.value
  if (!block || !current) return
  const preview = previewExpand(current, doc.value.id, block.id)
  expandPlan.value = preview
  extractPlan.value = null
  status.value = preview.ok
    ? `Flatten Hierarchy would inline ${block.name}. Other instances stay. Nothing has changed yet.`
    : preview.message
}

function confirmFlatten(): void {
  const plan = expandPlan.value
  if (!plan?.ok) return
  const sheetId = doc.value.id
  applyProject(
    (current) => expandComponent(current, sheetId, plan.blockId),
    (value) => {
      expandPlan.value = null
      selected.value = new Set(value.blockIds)
      return `${plan.blockName} was flattened into this sheet. The shared definition remains for other instances.`
    },
    'Flatten Hierarchy',
  )
}

function startMakeUniqueFromSelection(): void {
  const block = oneBlock.value
  if (!block) return
  openMakeUniqueDialog(block.id)
}

function loadH1aAcceptance(): void {
  openInstalled(h1aAcceptanceProject(), 'H1a sample: U1 and U2 share Counter. Use Hierarchy commands in the Components panel.')
}

function loadG1g2Acceptance(): void {
  openInstalled(
    g1g2AcceptanceProject(),
    'G1/G2 sample: GfxA/GfxB (graphical), W1/W2 (wired + junction). Alt+click edits one member; toolbar Group/Ungroup.',
  )
}

function loadProject(): void {
  const sample = sampleProject()
  const root = documentById(sample, sample.rootDocumentId)
  if (!root) {
    status.value = 'The sample project has no root diagram.'
    return
  }
  bindTransactions(sample)
  interfaceFocus.value = null
  extractPlan.value = null
  expandPlan.value = null
  navPast.length = 0
  navFuture.length = 0
  viewMemory.clear()
  hierarchyOpenSelectionSnapshot = null
  expanded.value = []
  navigation.value = rootLocation(sample)
  selected.value = new Set()
  clearWireDraft()
  editingSymbol.value = null
  rebindAfterProject()
  refreshHistory()
  const bounds = contentBounds(doc.value)
  frame.value = { mode: 'fit', x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, zoom: 1, token: (frame.value?.token ?? 0) + 1 }
  syncNav()
  resetSheetTabsForLocation(rootLocation(sample))
  const notes = validateProject(sample)
  status.value = notes.length === 0 ? `Project ${sample.name}. U1 and U2 share one counter diagram.` : notes[0]?.message ?? 'Project loaded.'
}

function openInstance(blockId: string): void {
  const current = project.value
  const location = navigation.value
  if (!current || !location) return
  const move = descend(current, location, blockId)
  if (move.kind === 'stay') {
    status.value = move.message
    return
  }
  const stashed = hierarchyOpenSelectionSnapshot !== null
  if (stashed) stashViewMemoryForHierarchyOpen(location)
  showLocation(move.location, true, !stashed)
  status.value = sharedDefinitionLabel(current, navigation.value ?? move.location) ?? 'Opened the shared diagram.'
}

function closeOpenAs(): void {
  openAsBlock.value = null
  contextMenu.value = null
}

function dismissOpenAs(): void {
  closeOpenAs()
  status.value = 'Open as cancelled.'
}

function blockOpenKind(blockId: string): 'diagram' | 'choose' | 'other' | 'boundary' | 'missing' | 'none' {
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!block) return 'missing'
  if (!block.componentId && block.name === 'Boundary') return 'boundary'
  if (!project.value) return 'none'
  if (!block.componentId) return 'choose'
  const component = project.value.components.find((item) => item.id === block.componentId)
  if (!component || component.implementation.kind === 'none') return 'choose'
  if (component.implementation.kind === 'diagram') return 'diagram'
  return 'other'
}

function showOpenAs(blockId: string): void {
  if (!project.value) {
    status.value = 'Open as needs a project. Use New project.'
    return
  }
  const kind = blockOpenKind(blockId)
  if (kind === 'boundary') {
    status.value = 'Boundary stays the interface of this diagram.'
    return
  }
  if (kind !== 'choose') return
  contextMenu.value = null
  selected.value = new Set([blockId])
  openAsBlock.value = blockId
  status.value = 'Choose what this block opens. Cancel leaves the sheet unchanged.'
}

function onBlockContext(blockId: string, event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!block) return
  if (!block.componentId && block.name === 'Boundary') return
  applyBlockContextSelection(blockId, event)
  contextMenu.value = { kind: 'block', blockId, x: event.clientX, y: event.clientY }
}

function onGraphicPathContext(pathId: string, event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  const path = doc.value.graphicPaths.find((item) => item.id === pathId)
  if (!path) return
  const includeLocked = explicitLockedSelectionRequested(event.altKey)
  const shift = event.shiftKey
  const locked = path.locked === true
  if (locked && !includeLocked && !graphicPathIsSelected(pathId)) return
  if (locked && includeLocked && shift) {
    toggleGraphicPathInSelection(pathId)
  } else if (!graphicPathIsSelected(pathId)) {
    focusGraphicPathSelection([pathId])
  }
  contextMenu.value = {
    kind: 'graphicPath',
    pathIds: [...selectedGraphicPathIds.value],
    x: event.clientX,
    y: event.clientY,
  }
}

function runGraphicPathContextLock(locked: boolean): void {
  const menu = contextMenu.value
  if (!menu || menu.kind !== 'graphicPath') return
  const ids = menu.pathIds
  contextMenu.value = null
  if (ids.length === 0) return
  focusGraphicPathSelection(ids)
  runUniversalLockUnlock(locked)
}

function runGraphicPathContextDuplicate(): void {
  const menu = contextMenu.value
  if (!menu || menu.kind !== 'graphicPath') return
  contextMenu.value = null
  focusGraphicPathSelection(menu.pathIds)
  duplicateSelection()
}

function onStageContextMenu(event: MouseEvent): void {
  // RMB is reserved for menus — never pan/zoom. Stub menu on empty canvas (D5b.5a).
  if (event.button !== 2 && event.type === 'contextmenu') {
    // contextmenu fires after button 2; still prevent browser menu on stage chrome.
  }
  const target = event.target
  if (target instanceof Element && target.closest('.vue-flow__node, .context-menu, .open-as, .props, .palette, button, input, select, textarea')) {
    return
  }
  event.preventDefault()
  contextMenu.value = { kind: 'stage', x: event.clientX, y: event.clientY }
}

function runContextAction(): void {
  const menu = contextMenu.value
  if (!menu || menu.kind !== 'block') return
  const kind = blockOpenKind(menu.blockId)
  contextMenu.value = null
  if (kind === 'diagram' || kind === 'other') {
    openInstance(menu.blockId)
    return
  }
  showOpenAs(menu.blockId)
}

function runStageContextPaste(): void {
  contextMenu.value = null
  if (clip && fragmentHasPasteableContent(clip)) {
    paste()
    return
  }
  status.value = 'No in-memory copy. Use Ctrl+V for the system clipboard, or copy blocks first.'
}

function confirmOpenAs(): void {
  const blockId = openAsBlock.value
  const sheetId = doc.value.id
  if (!blockId) return
  openAsBlock.value = null
  applyProject(
    (current) => openAsDiagram(current, sheetId, blockId),
    (value) => {
      interfaceFocus.value = value.componentId
      const current = project.value
      const location = navigation.value
      if (current && location) {
        const move = descend(current, location, blockId)
        if (move.kind === 'ok') showLocation(move.location, true)
      }
      return value.createdDefinition ? 'This block now opens a diagram.' : 'The implementation diagram is open.'
    },
  )
}

function stabilizePath(): void {
  const current = project.value
  const location = navigation.value
  if (!current || !location) return
  const resolved = resolveLocation(current, location.steps)
  if (!resolved.message) return
  navigation.value = resolved.location
  const sheet = documentById(current, resolved.location.documentId)
  if (sheet) doc.value = sheet
  status.value = resolved.message
}

function syncNav(): void {
  canNavBack.value = navPast.length > 0
  canNavForward.value = navFuture.length > 0
}

function goToSteps(steps: InstanceStep[], record: boolean): void {
  const current = project.value
  if (!current) return
  const resolved = resolveLocation(current, steps)
  showLocation(resolved.location, record)
  if (resolved.message) status.value = resolved.message
}

function goRoot(): void {
  const current = project.value
  if (!current) return
  showLocation(rootLocation(current), true)
}

function goParent(): void {
  const current = project.value
  const location = navigation.value
  if (!current || !location) return
  showLocation(parentLocation(current, location), true)
}

function goBack(): void {
  const previous = navPast.pop()
  const location = navigation.value
  if (!previous || !location) return
  navFuture.push(location)
  showLocation(previous, false)
}

function goForward(): void {
  const next = navFuture.pop()
  const location = navigation.value
  if (!next || !location) return
  navPast.push(location)
  showLocation(next, false)
}

function toggleBranch(key: string): void {
  expanded.value = expanded.value.includes(key) ? expanded.value.filter((item) => item !== key) : [...expanded.value, key]
}

function shiftSymbolPin(): void {
  const pin = doc.value.symbols.find((symbol) => symbol.id === 'sym_counter')?.ports.find((item) => item.id === 'pin_q')
  if (!pin) {
    status.value = 'Load the symbol sheet. The q pin has to be on the symbol.'
    return
  }
  const next = pin.t === 0.2 ? 0.5 : 0.2
  edits().execute((draft) => {
    moveSymbolPort(draft, 'sym_counter', 'pin_q', 'right', next)
  })
  refreshHistory()
  status.value = 'Symbol pin moved. Both instances follow it, and the wire keeps its port ids.'
}

function dropSymbolPin(): void {
  const pin = doc.value.symbols.find((symbol) => symbol.id === 'sym_counter')?.ports.find((item) => item.id === 'pin_q')
  if (!pin) {
    status.value = 'The q pin is already gone from the symbol.'
    return
  }
  edits().execute((draft) => {
    removeSymbolPort(draft, 'sym_counter', 'pin_q')
  })
  refreshHistory()
  const found = symbolDiagnostics(doc.value).find((item) => item.kind === 'missing-port' && item.symbolPortId === 'pin_q')
  status.value = found?.message ?? 'Pin removed from the symbol.'
}

function addFrom(template: BlockTemplate): void {
  let id = ''
  edits().execute((draft) => {
    id = placeTemplate(draft, template, activeSnapEnabled(), activeSnapSpacing())
  })
  selected.value = new Set([id])
  refreshHistory()
  status.value = 'Block added.'
}

function onNodeDoubleClick(payload: { node: { id: string }; event: MouseEvent | TouchEvent }): void {
  if (payload.event instanceof MouseEvent) {
    if (Date.now() < hierarchyNavSuppressUntil || modifierBlocksHierarchyNavigation(payload.event)) return
  }
  if (!project.value) {
    status.value = 'Open as needs a project. Use New project.'
    return
  }
  const kind = blockOpenKind(payload.node.id)
  if (kind === 'choose') {
    showOpenAs(payload.node.id)
    return
  }
  if ((kind === 'diagram' || kind === 'other') && mixedKindSelectionActive.value) {
    preserveParentMixedHierarchySnapshot()
  }
  if (kind === 'diagram' || kind === 'other') openInstance(payload.node.id)
}

function onBlockBodyPointerDown(blockId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0 || !mixedKindSelectionActive.value) return
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!block) return
  event.stopPropagation()
  event.preventDefault()
  lastMixedBlockPointerDown = { x: event.clientX, y: event.clientY }
  const openKind = blockOpenKind(blockId)
  const shift = event.shiftKey || event.getModifierState('Shift')
  const alt = explicitLockedSelectionRequested(event.altKey)
  if (openKind === 'diagram' || openKind === 'other') {
    preserveParentMixedHierarchySnapshot()
    if (shift || alt) {
      handleMixedKindObjectPointerDown({ kind: 'block', id: blockId }, event, block.locked === true)
      markHierarchyNavSuppressedAfterModifierGesture(event)
    }
    return
  }
  handleMixedKindObjectPointerDown({ kind: 'block', id: blockId }, event, block.locked === true)
  markHierarchyNavSuppressedAfterModifierGesture(event)
}

function onNodeClick(payload: { node: { id: string }; event: MouseEvent | TouchEvent }): void {
  if (payload.event instanceof MouseEvent && payload.event.button !== 0) return
  if (!(payload.event instanceof MouseEvent)) return
  if (mixedKindSelectionActive.value) {
    const id = payload.node.id
    if (payload.event instanceof MouseEvent) markHierarchyNavSuppressedAfterModifierGesture(payload.event)
    if (payload.event.detail === 1) {
      const openKind = blockOpenKind(id)
      if (openKind === 'diagram' || openKind === 'other') preserveParentMixedHierarchySnapshot()
      else hierarchyOpenSelectionSnapshot = null
    }
    if (mixedBlockGestureClickSuppressed) {
      mixedBlockGestureClickSuppressed = false
      lastMixedBlockPointerDown = null
      return
    }
    if (
      lastMixedBlockPointerDown &&
      duplicateDragMoved(
        payload.event.clientX - lastMixedBlockPointerDown.x,
        payload.event.clientY - lastMixedBlockPointerDown.y,
      )
    ) {
      lastMixedBlockPointerDown = null
      return
    }
    lastMixedBlockPointerDown = null
    if (!(payload.event instanceof MouseEvent) || payload.event.shiftKey || payload.event.altKey) return
    return
  }
  focusDiagramSurface()
  selectedPort.value = null
  selectedSegment.value = null
  const id = payload.node.id
  const block = doc.value.blocks.find((item) => item.id === id)
  const preClickSelection = normalizeRefs([...canonicalSelection.value])
  applyCanonicalObjectClick(
    canonicalClickInput({ kind: 'block', id }, payload.event, block?.locked === true),
  )
  if (payload.event.detail === 1) {
    const openKind = blockOpenKind(id)
    if (openKind === 'diagram' || openKind === 'other') hierarchyOpenSelectionSnapshot = preClickSelection
    else hierarchyOpenSelectionSnapshot = null
  }
}

function beginResizeGesture(drag: ResizeDrag): void {
  resizeDrag = drag
  resizing.value = true
  beginSheetLocalDocumentGesture()
  window.addEventListener('pointermove', onResizeMove)
  window.addEventListener('pointerup', onResizeEnd)
  window.addEventListener('pointercancel', onResizeCancel)
}

function onGroupResizeStart(handle: ResizeHandle, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  const group = activeGroup.value
  if (!group) return
  const mode = groupResizeMode(doc.value, group.blockIds)
  if (mode === 'disabled') return
  const bounds = boundsOfBlocks(doc.value, group.blockIds)
  if (!bounds) return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  event.stopPropagation()
  event.preventDefault()
  const members = group.blockIds.map((id) => {
    const member = doc.value.blocks.find((item) => item.id === id)!
    return { id, origin: { x: member.x, y: member.y, width: member.width, height: member.height } }
  })
  beginResizeGesture({
    kind: mode === 'uniform' ? 'group-uniform' : 'group-free',
    blockId: group.blockIds[0]!,
    handle,
    origin: { ...bounds },
    members,
    cancelled: false,
  })
}

function onResizeStart(blockId: string, handle: ResizeHandle, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  if (activeGroup.value) return
  const uniformAnchor = memberUniformResizeAnchorId.value
  const single = selected.value.size === 1 && selected.value.has(blockId)
  const multi = uniformAnchor === blockId
  if (!single && !multi) return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!block || block.locked) return
  if (single) selected.value = new Set([blockId])
  const members = multi
    ? [...selected.value].map((id) => {
        const member = doc.value.blocks.find((item) => item.id === id)!
        return { id, origin: { x: member.x, y: member.y, width: member.width, height: member.height } }
      })
    : [
        {
          id: blockId,
          origin: { x: block.x, y: block.y, width: block.width, height: block.height },
        },
      ]
  const origin =
    multi && members[0]
      ? members[0].origin
      : { x: block.x, y: block.y, width: block.width, height: block.height }
  beginResizeGesture({
    kind: multi ? 'multi-uniform' : 'block',
    blockId,
    handle,
    origin,
    members,
    cancelled: false,
  })
}

function stopResizeListeners(): void {
  window.removeEventListener('pointermove', onResizeMove)
  window.removeEventListener('pointerup', onResizeEnd)
  window.removeEventListener('pointercancel', onResizeCancel)
}

function onResizeMove(event: PointerEvent): void {
  const current = resizeDrag
  if (!current || current.cancelled || gestureLatch.isClosing) return
  const world = clientToWorld(event)
  edits().preview((draft) => {
    const snap = activeSnapEnabled()
    const spacing = activeSnapSpacing()
  if (current.kind === 'group-uniform') {
      const box = resizeBoxUniform(current.origin, current.handle, world, snap, spacing)
      applyUniformGroupResize(draft, current.origin, box, current.members)
      return
    }
    if (current.kind === 'group-free') {
      const box = resizeBox(current.origin, current.handle, world, snap, spacing)
      applyFreeGroupResize(draft, current.origin, box, current.members)
      return
    }
    if (current.kind === 'multi-uniform') {
      const box = resizeBoxUniform(current.origin, current.handle, world, snap, spacing)
      applyUniformGroupResize(draft, current.origin, box, current.members)
      return
    }
    const block = draft.blocks.find((item) => item.id === current.blockId)
    const symbol = block?.symbolId ? draft.symbols.find((item) => item.id === block.symbolId) : undefined
    const uniform = symbolResizePreservesAspect(symbol)
    const box = uniform
      ? resizeBoxProportional(current.origin, current.handle, world, snap, spacing)
      : resizeBox(current.origin, current.handle, world, snap, spacing)
    setBlockFields(draft, current.blockId, box)
  })
}

function onResizeEnd(): void {
  stopResizeListeners()
  const current = resizeDrag
  if (!current || current.cancelled || gestureLatch.isClosing) {
    resizeDrag = null
    resizing.value = false
    return
  }
  resizeDrag = null
  resizing.value = false
  // Defer commit one frame so window blur / visibilitychange from Alt-Tab can cancel first (E3).
  const lossAtStart = focusLossToken
  const origin = current.origin
  const blockId = current.blockId
  requestAnimationFrame(() => {
    if (gestureLatch.isClosing || lossAtStart !== focusLossToken) {
      if (edits().isGesturing) cancelActiveDocumentGesture('Resize cancelled.')
      return
    }
    if (!document.hasFocus() || document.visibilityState === 'hidden') {
      cancelActiveDocumentGesture('Resize cancelled.')
      return
    }
    if (!edits().isGesturing) return
    const members = current.members
    const changed = members.some((member) => {
      const block = doc.value.blocks.find((item) => item.id === member.id)
      const o = member.origin
      return Boolean(
        block &&
          (block.x !== o.x || block.y !== o.y || block.width !== o.width || block.height !== o.height),
      )
    })
    commitDocumentGesture()
    if (changed) {
      status.value =
        current.kind === 'block' ? 'Block resized.' : members.length > 1 ? 'Selection resized.' : 'Block resized.'
    }
  })
}

function onResizeCancel(): void {
  // onResizeEnd clears resizeDrag before the deferred commit. The handle then fires
  // lostpointercapture → resizeCancel; ignoring that lets the commit proceed. A real
  // mid-gesture cancel still has resizeDrag set (pointercancel / unexpected capture loss).
  if (!resizeDrag || gestureLatch.isClosing) return
  cancelActiveDocumentGesture('Resize cancelled.')
}

function isBlockDragInitEvent(ev: Event): ev is MouseEvent | PointerEvent {
  return ev instanceof MouseEvent || ev instanceof PointerEvent
}

function onDragStart(event: NodeDragEvent): void {
  if (tool.value !== 'select') return
  if (mixedKindSelectionActive.value) {
    mixedBlockGestureClickSuppressed = true
    return
  }
  // Vue Flow may emit drag-start more than once during multi-select drag; re-entering
  // would recapture baseline/origin mid-gesture and destabilize preview geometry.
  if (drag) return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  const id = event.node.id
  const dragged = doc.value.blocks.find((item) => item.id === id)
  if (dragged?.locked) return
  const ev = event.event
  if (!isBlockDragInitEvent(ev)) return
  const mode = blockDragMode(pointerShiftKey(ev))
  // Shift+drag on a block duplicates; do not treat as marquee (marquee starts on empty canvas).
  if (!selected.value.has(id)) {
    const alt = ev.altKey
    const group = !alt ? primaryGroupForBlock(doc.value, id) : null
    selected.value = new Set(group ? group.blockIds : [id])
  }
  const origin = new Map<string, Point>()
  for (const blockId of selected.value) {
    const block = doc.value.blocks.find((item) => item.id === blockId)
    if (block && !block.locked) origin.set(blockId, { x: block.x, y: block.y })
  }
  const base = origin.get(id)
  if (!base) return
  const match = groupMatchingSelection(doc.value, selected.value)
  drag = {
    origin,
    sourceIds: [...origin.keys()],
    baseX: base.x,
    baseY: base.y,
    pointerOrigin: clientToWorld(ev),
    cancelled: false,
    mode,
    duplicateGroupId: mode === 'duplicate' && match ? match.id : null,
    createdIds: [],
    lastDx: 0,
    lastDy: 0,
  }
  beginSheetLocalDocumentGesture()
  if (typeof document !== 'undefined') document.body.dataset.groupDragOrigin = String(origin.size)
  if (mode === 'duplicate') status.value = 'Duplicating… release to place, Esc to cancel.'
}

function applyGroupBlockDragPreview(dx: number, dy: number): void {
  const active = drag
  if (!active || active.cancelled || active.mode !== 'move') return
  setBlockPlacementPreviewMovedIds(new Set(active.origin.keys()))
  edits().preview((draft) => {
    const placements = new Map<string, { x: number; y: number }>()
    for (const [blockId, start] of active.origin) placements.set(blockId, { x: start.x + dx, y: start.y + dy })
    moveBlocksGroup(draft, placements)
  })
}

function onDrag(event: NodeDragEvent): void {
  if (mixedKindSelectionActive.value) return
  if (!drag || drag.cancelled || gestureLatch.isClosing) return
  const ev = event.event
  if (!isBlockDragInitEvent(ev)) return
  // Ignore Vue Flow drag events caused by programmatic node position rebinding during preview.
  const c2eBench = typeof document !== 'undefined' && document.body.dataset.c2eDriver === 'ready'
  if (!ev.isTrusted && !c2eBench) return
  const world = clientToWorld(ev)
  const dx = world.x - drag.pointerOrigin.x
  const dy = world.y - drag.pointerOrigin.y
  drag.lastDx = dx
  drag.lastDy = dy
  const origin = drag.origin
  const active = drag
  if (active.mode === 'duplicate') {
    setBlockPlacementPreviewMovedIds(null)
    const groupId = active.duplicateGroupId
    edits().preview((draft) => {
      // Baseline keeps originals; each preview rebuilds copies under the pointer (D5c.6).
      if (groupId) {
        const nextGroupId = duplicateGroup(draft, groupId, dx, dy)
        const copy = nextGroupId ? draft.groups.find((item) => item.id === nextGroupId) : null
        active.createdIds = copy ? [...copy.blockIds] : []
      } else {
        const map = duplicateBlocks(draft, active.sourceIds, dx, dy)
        active.createdIds = [...map.values()]
      }
    })
    return
  }
  applyGroupBlockDragPreview(dx, dy)
}

function onDragStop(): void {
  if (mixedKindSelectionActive.value) {
    drag = null
    if (typeof document !== 'undefined') delete document.body.dataset.groupDragOrigin
    return
  }
  const current = drag
  if (!current || current.cancelled || gestureLatch.isClosing) {
    drag = null
    if (typeof document !== 'undefined') delete document.body.dataset.groupDragOrigin
    return
  }
  if (current.mode === 'move') {
    applyGroupBlockDragPreview(current.lastDx, current.lastDy)
  }
  const mode = current.mode
  const ids = mode === 'duplicate' ? current.createdIds : [...current.origin.keys()]
  const moved = duplicateDragMoved(current.lastDx, current.lastDy)
  drag = null
  if (typeof document !== 'undefined') delete document.body.dataset.groupDragOrigin
  if (mode === 'duplicate' && !moved) {
    cancelActiveDocumentGesture()
    status.value = 'Duplicate cancelled (no move).'
    return
  }
  const lossAtStart = focusLossToken
  const createdIds = mode === 'duplicate' ? [...ids] : []
  requestAnimationFrame(() => {
    if (gestureLatch.isClosing || lossAtStart !== focusLossToken) {
      if (edits().isGesturing) cancelActiveDocumentGesture('Gesture cancelled.')
      return
    }
    if (!document.hasFocus() || document.visibilityState === 'hidden') {
      cancelActiveDocumentGesture('Gesture cancelled.')
      return
    }
    if (!edits().isGesturing) return
    const recorded = commitDocumentGesture((draft) => snapBlocks(draft, ids, activeSnapEnabled(), activeSnapSpacing()))
    if (!recorded) return
    if (mode === 'duplicate') {
      selected.value = new Set(createdIds.filter((id) => doc.value.blocks.some((block) => block.id === id)))
      selectedPort.value = null
      selectedSegment.value = null
      status.value = `Duplicated ${createdIds.length} block${createdIds.length === 1 ? '' : 's'}.`
    } else {
      status.value = 'Block moved.'
    }
  })
}

function nudgeGraphicPaths(dx: number, dy: number): void {
  const ids = unlockedGraphicPathIds(selectedGraphicPathIds.value)
  if (ids.length === 0) return
  edits().execute((draft) => {
    for (const id of ids) {
      const path = draft.graphicPaths.find((item) => item.id === id)
      if (!path || path.locked) continue
      const next = translateSnapshot(snapshotGraphicPath(path), dx, dy)
      const placement = {
        x: snapValue(next.x, activeSnapEnabled(), activeSnapSpacing()),
        y: snapValue(next.y, activeSnapEnabled(), activeSnapSpacing()),
      }
      applyGraphicPathSnapshot(draft, id, { ...next, ...placement })
    }
  })
  refreshHistory()
  status.value =
    ids.length > 1 ? `Nudged ${ids.length} graphic paths.` : 'Graphic path nudged.'
}

function onNudge(id: string, dx: number, dy: number): void {
  const ids = selected.value.has(id) ? [...selected.value] : [id]
  const movable = unlockedBlockIds(ids)
  if (movable.length === 0) return
  edits().execute((draft) => {
    const placements = new Map<string, { x: number; y: number }>()
    for (const blockId of movable) {
      const block = draft.blocks.find((item) => item.id === blockId)
      if (!block) continue
      placements.set(blockId, {
        x: snapValue(block.x + dx, activeSnapEnabled(), activeSnapSpacing()),
        y: snapValue(block.y + dy, activeSnapEnabled(), activeSnapSpacing()),
      })
    }
    if (placements.size > 0) moveBlocksGroup(draft, placements)
  })
  refreshHistory()
  status.value =
    movable.length > 1 ? `Nudged ${movable.length} blocks.` : 'Block moved. The label stays on its segment.'
}

function groupSelection(): void {
  const ids = [...selected.value]
  if (ids.length < 2) {
    status.value = 'Select at least two blocks.'
    return
  }
  let created = ''
  const ok = executeSheetTransaction('Group', (draft) => {
    created = groupBlocks(draft, ids) ?? ''
  })
  if (!ok) return
  refreshHistory()
  status.value = created ? 'Group created.' : 'Select at least two blocks.'
}

function ungroupSelection(): void {
  const groups =
    activeGroup.value != null
      ? [activeGroup.value]
      : groupsWhollyContainedInSelection(doc.value, selected.value)
  if (groups.length === 0) {
    status.value = 'Select a group, or click one member (Alt+click edits a single member).'
    return
  }
  executeSheetTransaction('Ungroup', (draft) => {
    for (const group of groups) ungroup(draft, group.id)
  })
  refreshHistory()
  status.value = groups.length === 1 ? 'Group removed.' : `${groups.length} groups removed.`
}

function commitActiveGroupName(event: Event): void {
  const group = activeGroup.value
  if (!group) return
  const name = (event.target as HTMLInputElement).value
  executeSheetTransaction('Rename group', (draft) => {
    renameGroup(draft, group.id, name)
  })
  refreshHistory()
  status.value = 'Group renamed.'
}

function duplicateSelection(): void {
  const refs = normalizeRefs(canonicalSelection.value)
  if (!selectionSupportsOperation(refs, 'duplicate')) {
    status.value = 'Nothing to duplicate.'
    return
  }
  const plan = planDuplicate(doc.value, refs)
  const applied = applyObjectOperationPlan(plan)
  if (applied) adoptSelectionAfterClipboard(() => {})
}

function copySelection(): void {
  const refs = normalizeRefs(canonicalSelection.value)
  if (!selectionSupportsOperation(refs, 'copy')) {
    status.value = 'Select a block, graphic path, or freehand stroke to copy.'
    return
  }
  const fragment = captureSelectionForCopy(doc.value, refs)
  if (!fragment || !fragmentHasPasteableContent(fragment)) {
    status.value = 'Select a block, graphic path, or freehand stroke to copy.'
    return
  }
  clip = fragment
  clipPasteCount = 0
  const total =
    fragment.blocks.length + (fragment.graphicPaths?.length ?? 0) + (fragment.strokes?.length ?? 0)
  status.value = total === 1 ? 'Copied 1 object.' : `Copied ${total} objects.`
}

function adoptClipboardFragment(fragment: Fragment): void {
  if (!fragmentsStructurallyEqual(clip, fragment)) {
    clip = fragment
    clipPasteCount = 0
  }
}

function paste(): void {
  if (!clip || !fragmentHasPasteableContent(clip)) {
    status.value = 'Clipboard is empty. Copy a selection first.'
    return
  }
  clipPasteCount += 1
  const dx = DUPLICATE_OFFSET * clipPasteCount
  const dy = DUPLICATE_OFFSET * clipPasteCount
  const plan = planPaste(doc.value, clip, dx, dy)
  const applied = applyObjectOperationPlan(plan)
  if (applied) adoptSelectionAfterClipboard(() => {})
}

function isNativeClipboardTarget(target: EventTarget | null): boolean {
  const nativeField = (node: EventTarget | null): boolean => {
    if (!(node instanceof HTMLElement)) return false
    if (node.isContentEditable) return true
    const tag = node.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
    return Boolean(
      node.closest(
        'input, textarea, select, [contenteditable="true"], [data-block-display-text], [data-block-name]',
      ),
    )
  }
  return nativeField(target) || nativeField(document.activeElement)
}

function viewportCenterWorld(): Point {
  const rect = stageEl.value?.getBoundingClientRect()
  if (!rect) return { x: 240, y: 200 }
  return clientPointToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2)
}

function focusImportedBlock(blockId: string): void {
  selected.value = new Set([blockId])
  selectedPort.value = null
  selectedSegment.value = null
  refreshHistory()
}

function importArtworkAt(bytes: Uint8Array, filename: string, claimedType: string, at: Point): void {
  let blockId = ''
  let reusedAsset = false
  let failure = ''
  const ok = executeSheetTransaction('Import artwork', (draft) => {
    const result = importArtworkToSheet(draft, bytes, filename, claimedType, at)
    if (!result.ok) {
      failure = result.message
      return
    }
    blockId = result.blockId
    reusedAsset = result.reusedAsset
  })
  if (!ok) return
  if (failure) {
    status.value = failure
    return
  }
  if (!blockId) return
  focusImportedBlock(blockId)
  status.value = reusedAsset ? 'Artwork inserted (existing asset reused).' : 'Artwork inserted.'
}

function importPlainTextAt(text: string, at: Point): void {
  let blockId = ''
  let failure = ''
  const ok = executeSheetTransaction('Paste text', (draft) => {
    const result = importPlainTextToSheet(draft, text, at)
    if (!result.ok) {
      failure = result.message
      return
    }
    blockId = result.blockId
  })
  if (!ok) return
  if (failure) {
    status.value = failure
    return
  }
  if (!blockId) return
  focusImportedBlock(blockId)
  status.value = 'Text box inserted from clipboard.'
}

function onWindowCopy(event: ClipboardEvent): void {
  if (activeSymbol.value) return
  if (isNativeClipboardTarget(event.target)) return
  const hasCopyableSelection =
    selected.value.size > 0 ||
    selectedGraphicPathIds.value.size > 0 ||
    selectedStrokeIds.value.size > 0
  if (!stageCopyPublish && !hasCopyableSelection) return
  if (hasCopyableSelection && (!clip || !fragmentHasPasteableContent(clip))) copySelection()
  if (!clip || !fragmentHasPasteableContent(clip)) return
  const board = event.clipboardData
  if (!board) return
  event.preventDefault()
  writeFragmentToDataTransfer(board, clip)
  stageCopyPublish = false
}

async function onWindowPaste(event: ClipboardEvent): Promise<void> {
  if (activeSymbol.value) return
  if (isNativeClipboardTarget(event.target)) return
  const data = event.clipboardData
  if (!data) return
  const sheetToken = activeSheetId()

  const fragment = readFragmentFromDataTransfer(data)
  if (fragment) {
    event.preventDefault()
    adoptClipboardFragment(fragment)
    paste()
    return
  }

  if (clipboardHasImage(data)) {
    event.preventDefault()
    const payload = await readClipboardImageBytes(data)
    if (activeSheetId() !== sheetToken) {
      status.value = 'Paste cancelled — the active sheet changed.'
      return
    }
    if (!payload) {
      status.value = 'The clipboard image could not be read.'
      return
    }
    importArtworkAt(payload.bytes, payload.name, payload.type, viewportCenterWorld())
    return
  }

  const plain = data.getData('text/plain')
  if (plain.trim().length > 0 && !parseFragmentFromClipboardText(plain)) {
    event.preventDefault()
    importPlainTextAt(plain, viewportCenterWorld())
    return
  }

  if (clipboardClaimsFragment(data)) {
    status.value = 'The Diagram Lab clipboard fragment could not be read.'
    return
  }
  event.preventDefault()
  status.value = 'Nothing to paste from the clipboard.'
}

function requestArtworkImport(): void {
  artworkFileEl.value?.click()
}

async function onArtworkFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const bytes = new Uint8Array(await file.arrayBuffer())
  importArtworkAt(bytes, file.name, file.type, viewportCenterWorld())
}

function onStageDragOver(event: DragEvent): void {
  if (activeSymbol.value) return
  const types = [...(event.dataTransfer?.types ?? [])]
  if (types.includes('Files')) {
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  }
}

async function onStageDrop(event: DragEvent): Promise<void> {
  if (activeSymbol.value) return
  const file = [...(event.dataTransfer?.files ?? [])].find((item) => item.type.startsWith('image/') || /\.(png|jpe?g|svg|webp)$/i.test(item.name))
  if (!file) return
  event.preventDefault()
  const bytes = new Uint8Array(await file.arrayBuffer())
  importArtworkAt(bytes, file.name, file.type, clientPointToWorld(event.clientX, event.clientY))
}

function focusPortSelection(portId: string): void {
  clearMixedKindClickPending()
  universalSelection.clearCanonical()
  selected.value = new Set()
  clearGraphicPathSelection()
  clearStrokeSelection()
  selectedPort.value = portId
  selectedSegment.value = null
}

function focusSegmentSelection(segmentId: string): void {
  clearMixedKindClickPending()
  universalSelection.clearCanonical()
  selected.value = new Set()
  clearGraphicPathSelection()
  clearStrokeSelection()
  selectedPort.value = null
  selectedSegment.value = segmentId
}

function removeSelection(): void {
  const refs = normalizeRefs(canonicalSelection.value)
  const segmentId = refs.length === 0 && !selectedPort.value ? selectedSegment.value : null
  const portOnly = refs.length === 0 && !segmentId && selectedPort.value
  if (refs.length === 0 && !segmentId && !portOnly) return
  if (portOnly) {
    deleteActivePort()
    return
  }
  if (
    refs.length === 1 &&
    refs[0]!.kind === 'graphicPath' &&
    selectedGraphicVertexIndex.value !== null
  ) {
    const graphicPathId = refs[0]!.id
    const path = doc.value.graphicPaths.find((item) => item.id === graphicPathId)
    if (!path || path.locked) return
    const vertexIndex = selectedGraphicVertexIndex.value
    const snap = snapshotGraphicPath(path)
    const deleted = deleteVertexAt(snap, vertexIndex)
    if ('reason' in deleted) {
      status.value = deleted.reason
      return
    }
    const ok = executeSheetTransaction('Delete graphic vertex', (draft) => {
      applyGraphicPathSnapshot(draft, graphicPathId, deleted)
    })
    if (!ok) return
    selectedGraphicVertexIndex.value = null
    refreshHistory()
    status.value = 'Vertex removed.'
    return
  }
  if (refs.length > 0) {
    const plan = planDelete(doc.value, refs)
    applyObjectOperationPlan(plan)
    return
  }
  let created: string[] = []
  edits().execute((draft) => {
    if (segmentId) created = deleteSegment(draft, segmentId)
  })
  selected.value = new Set()
  clearStrokeSelection()
  selectedSegment.value = null
  selectedPort.value = null
  preview.value = null
  refreshHistory()
  status.value = created.length > 0 ? 'Segment removed. The disconnected piece has a new net id.' : 'Deleted.'
}

function portReach(): number {
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  return 16 / zoom
}

function beginAddPort(): void {
  chooseEditorTool('port')
}

function confirmPort(hit: { blockId: string; side: PortSide; t: number }): void {
  const block = doc.value.blocks.find((item) => item.id === hit.blockId)
  if (!block) return
  const owner = project.value ? componentOwningBlock(project.value, doc.value.id, block) : null
  if (owner) {
    const name = unusedPortName(owner.ports.map((port) => port.name))
    const componentId = owner.id
    const documentId = doc.value.id
    applyProject(
      (current) => addInterfacePort(current, componentId, name, hit.side, { documentId, blockId: block.id, t: hit.t }),
      (value) => {
        const sheet = project.value ? documentById(project.value, documentId) : null
        const created = sheet?.ports.find((port) => port.blockId === block.id && port.interfacePortId === value.interfacePortId)
        selected.value = new Set()
        selectedPort.value = created?.id ?? null
        return `Port ${name} was added to every instance. This block keeps the position you chose.`
      },
    )
    return
  }
  let created = ''
  edits().execute((draft) => {
    created = addPortAt(draft, block.id, hit.side, hit.t) ?? ''
  })
  selected.value = new Set()
  selectedPort.value = created || null
  refreshHistory()
  status.value = 'Port added.'
}

const activePort = computed(() => doc.value.ports.find((port) => port.id === selectedPort.value) ?? null)

const activePortEffectiveDirection = computed((): PortDirection => {
  const port = activePort.value
  return port ? resolvePortDirection(doc.value, port) : 'unspecified'
})

const activePortDirectionHint = computed(() => {
  const port = activePort.value
  if (!port?.direction) return ''
  const pin = symbolPinForPort(doc.value, port)
  if (pin?.direction) return `Instance override (symbol default: ${pin.direction}).`
  return 'Instance override.'
})

function commitPortName(event: Event): void {
  const port = activePort.value
  if (!port) return
  const name = (event.target as HTMLInputElement).value
  const decision = classifyPortDelete(project.value, doc.value, port.id)
  if (decision?.kind === 'logical') {
    const componentId = decision.componentId
    applyProject(
      (current) => renameInterfacePort(current, componentId, decision.interfacePortId, name),
      () => `Port renamed to ${name}. Connections were kept.`,
    )
    return
  }
  let renamed = false
  edits().execute((draft) => {
    renamed = renameInstancePort(draft, port.id, name)
  })
  refreshHistory()
  status.value = renamed ? 'Port renamed.' : 'That name is already used on this block.'
}

function commitPortSide(event: Event): void {
  const port = activePort.value
  if (!port) return
  const side = (event.target as HTMLSelectElement).value as PortSide
  edits().execute((draft) => placePort(draft, port.id, side, port.t ?? 0.5))
  refreshHistory()
  status.value = 'Port moved.'
}

function commitPortT(event: Event): void {
  const port = activePort.value
  if (!port) return
  const t = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(t)) return
  edits().execute((draft) => placePort(draft, port.id, port.side, t))
  refreshHistory()
  status.value = 'Port moved.'
}

function commitDiagramPortMarkerVisibility(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as PortMarkerVisibility
  let mutated = false
  edits().execute((draft) => {
    mutated = setDiagramPortMarkerVisibility(draft, value)
  })
  if (!mutated) return
  refreshHistory()
  status.value = `Port markers: ${value}.`
}

function commitDiagramArrowDefault(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as ArrowheadDiagramDefault
  const expected: ArrowheadDiagramDefault = value === 'automatic' ? 'automatic' : 'none'
  let mutated = false
  edits().execute((draft) => {
    mutated = setDiagramArrowheadDefault(draft, value)
  })
  if (!mutated) return
  if (diagramArrowheadDefault(doc.value) === expected) {
    refreshHistory()
    status.value = 'Diagram arrow default updated.'
    return
  }
  status.value = 'The diagram arrow default could not be saved. Use New project or Reload.'
}

function commitSegmentArrowOverride(event: Event): void {
  const segment = selectedWireSegment.value
  if (!segment) return
  const value = (event.target as HTMLSelectElement).value as ArrowheadSegmentOverride
  let changed = false
  edits().execute((draft) => {
    changed = setSegmentArrowheads(draft, segment.id, value === 'inherit' ? null : value)
  })
  if (changed) {
    refreshHistory()
    status.value = 'Segment arrowheads updated.'
  }
}

function resetSegmentArrowOverride(): void {
  const segment = selectedWireSegment.value
  if (!segment) return
  let changed = false
  edits().execute((draft) => {
    changed = resetSegmentArrowheads(draft, segment.id)
  })
  if (changed) {
    refreshHistory()
    status.value = 'Segment uses diagram default.'
  }
}

function commitPortDirection(event: Event): void {
  const port = activePort.value
  if (!port) return
  const choice = (event.target as HTMLSelectElement).value as PortDirection
  let changed = false
  edits().execute((draft) => {
    changed = setPortDirection(draft, port.id, choice)
  })
  if (changed) {
    refreshHistory()
    status.value = 'Port direction updated.'
  }
}

function deleteActivePort(): void {
  const port = activePort.value
  if (!port) return
  const decision = classifyPortDelete(project.value, doc.value, port.id)
  if (!decision) return
  if (decision.kind === 'logical') {
    const componentId = decision.componentId
    applyProject(
      (current) => removeInterfacePort(current, componentId, decision.interfacePortId),
      () => 'Logical port removed.',
    )
    return
  }
  if (decision.kind === 'dangling') {
    if (decision.wired) {
      status.value = 'This port cites a logical port that is not on the component. The port and the wire were kept.'
      return
    }
    edits().execute((draft) => {
      removeUnwiredPort(draft, port.id)
    })
    selectedPort.value = null
    refreshHistory()
    status.value = 'This port cited a logical port that is not on the component. It was removed from this instance.'
    return
  }
  if (decision.kind === 'wired') {
    status.value = 'This port has a wire. The port and the wire were kept.'
    return
  }
  edits().execute((draft) => {
    removeUnwiredPort(draft, port.id)
  })
  selectedPort.value = null
  refreshHistory()
  status.value = 'Port removed.'
}

function stopPortListeners(): void {
  window.removeEventListener('pointermove', onPortMove)
  window.removeEventListener('pointerup', onPortEnd)
  window.removeEventListener('pointercancel', onPortCancel)
}

function guidedPortContext(port: { blockId: string; symbolPortId?: string | null; placed?: boolean; guideU?: number; side: Port['side']; t?: number }) {
  if (port.placed) return null
  const block = doc.value.blocks.find((item) => item.id === port.blockId)
  if (!block?.symbolId) return null
  const symbol = doc.value.symbols.find((item) => item.id === block.symbolId)
  if (!symbol) return null
  const symbolPort = port.symbolPortId ? symbol.ports.find((item) => item.id === port.symbolPortId) : undefined
  const model = resolveGuidedPortModel(symbol, port as Port, symbolPort)
  if (!model || !model.pin.guideId) return null
  const guide = findSymbolGuide(symbol, model.pin.guideId)
  if (!guide || guide.kind !== 'ellipse') return null
  return { block, symbol, pin: model.pin, guide }
}

function onPortDown(blockId: string, portId: string, event: PointerEvent): void {
  if (event.button !== 0 || resizing.value) return
  if (tool.value === 'wire') {
    if (edits().isGesturing) cancelActiveDocumentGesture()
    focusDiagramSurface()
    const port = doc.value.ports.find((item) => item.id === portId && item.blockId === blockId)
    if (!port) return
    const at = portAnchor(doc.value, portId)
    if (!at) return
    const hit = snapFreeHit(snapTarget(doc.value, at))
    applyWirePointerHit(event, hit)
    return
  }
  if (tool.value !== 'select') return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  const port = doc.value.ports.find((item) => item.id === portId && item.blockId === blockId)
  if (!port) return
  focusPortSelection(portId)
  const guided = guidedPortContext(port)
  const baselineU = guided ? (port.guideU ?? guided.pin.u ?? 0) : undefined
  portDragPortId.value = portId
  portDrag = {
    portId,
    side: port.side,
    t: port.t ?? 0.5,
    placed: Boolean(port.placed),
    cancelled: false,
    guided:
      guided && typeof baselineU === 'number'
        ? { lastU: baselineU, guideU: port.guideU }
        : undefined,
  }
  beginSheetLocalDocumentGesture()
  window.addEventListener('pointermove', onPortMove)
  window.addEventListener('pointerup', onPortEnd)
  window.addEventListener('pointercancel', onPortCancel)
  try {
    ;(event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
  } catch {
    // Window listeners still drive the drag when capture is unavailable.
  }
}

function onPortMove(event: PointerEvent): void {
  const current = portDrag
  if (!current || current.cancelled || gestureLatch.isClosing) return
  const port = doc.value.ports.find((item) => item.id === current.portId)
  const block = port ? doc.value.blocks.find((item) => item.id === port.blockId) : undefined
  if (!block || !port) return
  if (current.guided) {
    const guided = guidedPortContext(port)
    if (!guided) return
    const world = clientToWorld(event)
    const sx = guided.symbol.width > 0 ? guided.block.width / guided.symbol.width : 1
    const sy = guided.symbol.height > 0 ? guided.block.height / guided.symbol.height : 1
    const scaled = scaleEllipseGuide(guided.guide, sx, sy)
    const local = { x: world.x - guided.block.x, y: world.y - guided.block.y }
    // Guide constraint wins over Cartesian grid snapping (A2-P1).
    const projected = projectOntoEllipseGuide(scaled, local)
    const continuous = continuousGuideU(current.guided.lastU, projected)
    current.guided.lastU = continuous
    const u = ((continuous % 1) + 1) % 1
    edits().preview((draft) => placeGuidedPort(draft, current.portId, u))
    return
  }
  const place = borderPlacement(block, clientToWorld(event), activeSnapEnabled(), activeSnapSpacing())
  edits().preview((draft) => placePort(draft, current.portId, place.side, place.t))
}

function onPortEnd(): void {
  stopPortListeners()
  const current = portDrag
  if (!current || current.cancelled || gestureLatch.isClosing) {
    portDrag = null
    portDragPortId.value = null
    return
  }
  portDrag = null
  portDragPortId.value = null
  const lossAtStart = focusLossToken
  const snapshot = { ...current, guided: current.guided ? { ...current.guided } : undefined }
  requestAnimationFrame(() => {
    if (gestureLatch.isClosing || lossAtStart !== focusLossToken) {
      if (edits().isGesturing) cancelActiveDocumentGesture('Port move cancelled.')
      return
    }
    if (!document.hasFocus() || document.visibilityState === 'hidden') {
      cancelActiveDocumentGesture('Port move cancelled.')
      return
    }
    if (!edits().isGesturing) return
    const port = doc.value.ports.find((item) => item.id === snapshot.portId)
    const changed = Boolean(
      port &&
        (snapshot.guided
          ? Math.abs((port.guideU ?? -1) - (snapshot.guided.guideU ?? -1)) > 1e-6 ||
            (typeof port.guideU === 'number') !== (typeof snapshot.guided.guideU === 'number')
          : port.side !== snapshot.side ||
            Math.abs((port.t ?? 0) - snapshot.t) > 1e-6 ||
            Boolean(port.placed) !== snapshot.placed),
    )
    commitDocumentGesture()
    if (changed) status.value = 'Port moved.'
  })
}

function onPortCancel(): void {
  if (!portDrag || gestureLatch.isClosing) return
  cancelActiveDocumentGesture('Port move cancelled.')
}

function stopLabelListeners(): void {
  window.removeEventListener('pointermove', onLabelMove)
  window.removeEventListener('pointerup', onLabelEnd)
  window.removeEventListener('pointercancel', onLabelCancel)
}

/** Hit priority: label above wire `.hit` (D5c.1). */
function onLabelDown(labelId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0 || spaceHeld.value) return
  event.stopPropagation()
  event.preventDefault()
  const label = doc.value.labels.find((item) => item.id === labelId)
  if (!label || label.anchor.kind !== 'segment') return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  labelDrag = {
    labelId,
    origin: {
      edge: label.anchor.edge,
      distance: label.anchor.distance,
      offset: label.anchor.offset,
      shiftX: label.anchor.shift?.x ?? 0,
      shiftY: label.anchor.shift?.y ?? 0,
    },
    cancelled: false,
  }
  focusSegmentSelection(label.anchor.segmentId)
  beginDocumentGesture()
  // Window listeners only — setPointerCapture on the label would fire lostpointercapture
  // on the world SVG after pointerup and cancel the deferred commit (same class of bug as E3 resize).
  window.addEventListener('pointermove', onLabelMove)
  window.addEventListener('pointerup', onLabelEnd)
  window.addEventListener('pointercancel', onLabelCancel)
}

function onLabelMove(event: PointerEvent): void {
  const current = labelDrag
  if (!current || current.cancelled || gestureLatch.isClosing) return
  const world = clientToWorld(event)
  edits().preview((draft) => {
    placeLabelAt(draft, current.labelId, world)
  })
}

function onLabelEnd(): void {
  stopLabelListeners()
  const current = labelDrag
  if (!current || current.cancelled || gestureLatch.isClosing) {
    labelDrag = null
    return
  }
  labelDrag = null
  const lossAtStart = focusLossToken
  const snapshot = { ...current, origin: { ...current.origin } }
  requestAnimationFrame(() => {
    if (gestureLatch.isClosing || lossAtStart !== focusLossToken) {
      if (edits().isGesturing) cancelActiveDocumentGesture('Label move cancelled.')
      return
    }
    if (!document.hasFocus() || document.visibilityState === 'hidden') {
      cancelActiveDocumentGesture('Label move cancelled.')
      return
    }
    if (!edits().isGesturing) return
    const label = doc.value.labels.find((item) => item.id === snapshot.labelId)
    const changed = Boolean(
      label &&
        label.anchor.kind === 'segment' &&
        (label.anchor.edge !== snapshot.origin.edge ||
          Math.abs(label.anchor.distance - snapshot.origin.distance) > 1e-6 ||
          Math.abs(label.anchor.offset - snapshot.origin.offset) > 1e-6 ||
          Math.abs((label.anchor.shift?.x ?? 0) - snapshot.origin.shiftX) > 1e-6 ||
          Math.abs((label.anchor.shift?.y ?? 0) - snapshot.origin.shiftY) > 1e-6),
    )
    commitDocumentGesture()
    if (changed) status.value = 'Label moved.'
  })
}

function onLabelCancel(): void {
  if (!labelDrag || gestureLatch.isClosing) return
  cancelActiveDocumentGesture('Label move cancelled.')
}

function stopDisplayTextListeners(): void {
  window.removeEventListener('pointermove', onDisplayTextMove)
  window.removeEventListener('pointerup', onDisplayTextEnd)
  window.removeEventListener('pointercancel', onDisplayTextCancel)
}

/**
 * P3a: drag the multiline display-text group. Reuses label-drag history pattern
 * (begin/preview/commit, window listeners, Escape cancel). Offset is centre-relative
 * and not grid-snapped so presentation can be adjusted finely.
 */
function onDisplayTextDown(blockId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0 || spaceHeld.value) return
  event.stopPropagation()
  event.preventDefault()
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!block || !block.displayText || block.showDisplayText === false) return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  displayTextDrag = {
    blockId,
    originX: block.displayTextOffset?.x ?? 0,
    originY: block.displayTextOffset?.y ?? 0,
    startClientX: event.clientX,
    startClientY: event.clientY,
    cancelled: false,
  }
  beginDocumentGesture()
  window.addEventListener('pointermove', onDisplayTextMove)
  window.addEventListener('pointerup', onDisplayTextEnd)
  window.addEventListener('pointercancel', onDisplayTextCancel)
}

function onDisplayTextMove(event: PointerEvent): void {
  const current = displayTextDrag
  if (!current || current.cancelled || gestureLatch.isClosing) return
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  const dx = (event.clientX - current.startClientX) / zoom
  const dy = (event.clientY - current.startClientY) / zoom
  // Integer diagram units, no GRID snap — fine presentation placement (P3a).
  const next = { x: Math.round(current.originX + dx), y: Math.round(current.originY + dy) }
  edits().preview((draft) => {
    setDisplayTextOffset(draft, current.blockId, next)
  })
}

function onDisplayTextEnd(): void {
  stopDisplayTextListeners()
  const current = displayTextDrag
  if (!current || current.cancelled || gestureLatch.isClosing) {
    displayTextDrag = null
    return
  }
  displayTextDrag = null
  const lossAtStart = focusLossToken
  const snapshot = { ...current }
  requestAnimationFrame(() => {
    if (gestureLatch.isClosing || lossAtStart !== focusLossToken) {
      if (edits().isGesturing) cancelActiveDocumentGesture('Display text move cancelled.')
      return
    }
    if (!document.hasFocus() || document.visibilityState === 'hidden') {
      cancelActiveDocumentGesture('Display text move cancelled.')
      return
    }
    if (!edits().isGesturing) return
    const block = doc.value.blocks.find((item) => item.id === snapshot.blockId)
    const ox = block?.displayTextOffset?.x ?? 0
    const oy = block?.displayTextOffset?.y ?? 0
    const changed = Math.abs(ox - snapshot.originX) > 1e-6 || Math.abs(oy - snapshot.originY) > 1e-6
    commitDocumentGesture()
    if (changed) status.value = 'Display text moved.'
  })
}

function onDisplayTextCancel(): void {
  if (!displayTextDrag || gestureLatch.isClosing) return
  cancelActiveDocumentGesture('Display text move cancelled.')
}

function commitDisplayTextOffsetAxis(axis: 'x' | 'y', event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  if (!Number.isFinite(parsed)) return
  const currentX = block.displayTextOffset?.x ?? 0
  const currentY = block.displayTextOffset?.y ?? 0
  const next = axis === 'x' ? { x: parsed, y: currentY } : { x: currentX, y: parsed }
  if (Math.abs(next.x - currentX) < 1e-9 && Math.abs(next.y - currentY) < 1e-9) return
  edits().execute((draft) => setDisplayTextOffset(draft, block.id, next))
  refreshHistory()
  input.blur()
  status.value = 'Display text position updated.'
}

function resetDisplayTextPosition(): void {
  const block = oneBlock.value
  if (!block?.displayTextOffset) return
  edits().execute((draft) => setDisplayTextOffset(draft, block.id, null))
  refreshHistory()
  status.value = 'Display text centred.'
}

function stopNameListeners(): void {
  window.removeEventListener('pointermove', onNameMove)
  window.removeEventListener('pointerup', onNameEnd)
  window.removeEventListener('pointercancel', onNameCancel)
}

function onNameDown(blockId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0 || spaceHeld.value) return
  const block = doc.value.blocks.find((item) => item.id === blockId)
  if (!block || block.showName === false || block.locked === true) return
  if (edits().isGesturing) cancelActiveDocumentGesture()
  nameDrag = {
    blockId,
    originX: block.nameOffset?.x ?? 0,
    originY: block.nameOffset?.y ?? 0,
    startClientX: event.clientX,
    startClientY: event.clientY,
    cancelled: false,
  }
  beginDocumentGesture()
  window.addEventListener('pointermove', onNameMove)
  window.addEventListener('pointerup', onNameEnd)
  window.addEventListener('pointercancel', onNameCancel)
}

function onNameMove(event: PointerEvent): void {
  const current = nameDrag
  if (!current || current.cancelled || gestureLatch.isClosing) return
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  const dx = (event.clientX - current.startClientX) / zoom
  const dy = (event.clientY - current.startClientY) / zoom
  const next = { x: Math.round(current.originX + dx), y: Math.round(current.originY + dy) }
  edits().preview((draft) => {
    setNameOffset(draft, current.blockId, next)
  })
}

function onNameEnd(): void {
  stopNameListeners()
  const current = nameDrag
  if (!current || current.cancelled || gestureLatch.isClosing) {
    nameDrag = null
    return
  }
  nameDrag = null
  const lossAtStart = focusLossToken
  const snapshot = { ...current }
  requestAnimationFrame(() => {
    if (gestureLatch.isClosing || lossAtStart !== focusLossToken) {
      if (edits().isGesturing) cancelActiveDocumentGesture('Instance name move cancelled.')
      return
    }
    if (!document.hasFocus() || document.visibilityState === 'hidden') {
      cancelActiveDocumentGesture('Instance name move cancelled.')
      return
    }
    if (!edits().isGesturing) return
    const block = doc.value.blocks.find((item) => item.id === snapshot.blockId)
    const ox = block?.nameOffset?.x ?? 0
    const oy = block?.nameOffset?.y ?? 0
    const changed = Math.abs(ox - snapshot.originX) > 1e-6 || Math.abs(oy - snapshot.originY) > 1e-6
    commitDocumentGesture()
    if (changed) status.value = 'Instance name moved.'
  })
}

function onNameCancel(): void {
  if (!nameDrag || gestureLatch.isClosing) return
  cancelActiveDocumentGesture('Instance name move cancelled.')
}

function commitNameOffsetAxis(axis: 'x' | 'y', event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  if (!Number.isFinite(parsed)) return
  const currentX = block.nameOffset?.x ?? 0
  const currentY = block.nameOffset?.y ?? 0
  const next = axis === 'x' ? { x: parsed, y: currentY } : { x: currentX, y: parsed }
  if (Math.abs(next.x - currentX) < 1e-9 && Math.abs(next.y - currentY) < 1e-9) return
  edits().execute((draft) => setNameOffset(draft, block.id, next))
  refreshHistory()
  input.blur()
  status.value = 'Instance name position updated.'
}

function resetNamePosition(): void {
  const block = oneBlock.value
  if (!block?.nameOffset) return
  edits().execute((draft) => setNameOffset(draft, block.id, null))
  refreshHistory()
  status.value = 'Instance name at default anchor.'
}

function commitName(event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const name = (event.target as HTMLInputElement).value
  edits().execute((draft) => setBlockFields(draft, block.id, { name }))
  refreshHistory()
  status.value = 'Block updated.'
}

function commitBlockVisibility(field: 'showName' | 'showPortNames' | 'showDisplayText', event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const input = event.target as HTMLInputElement
  const visible = input.checked
  const currently = block[field] !== false
  if (currently === visible) return
  edits().execute((draft) => setBlockFields(draft, block.id, { [field]: visible }))
  refreshHistory()
  // Leave the checkbox so Ctrl+Z reaches document history (P1-Fix).
  input.blur()
  status.value = 'Block presentation updated.'
}

function commitDisplayText(event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const next = (event.target as HTMLTextAreaElement).value
  const current = block.displayText ?? ''
  if (next === current) return
  edits().execute((draft) => setBlockFields(draft, block.id, { displayText: next }))
  refreshHistory()
  status.value = next.length > 0 ? 'Display text updated.' : 'Display text cleared.'
}

function commitLabelTypographyAlign(event: Event): void {
  const label = selectedNameLabel.value
  if (!label || !selectedLabelUsesCustomDisplay.value) return
  const select = event.target as HTMLSelectElement
  const value = select.value as TextAlign
  let changed = false
  edits().execute((draft) => {
    changed = setLabelTypography(draft, label.id, { textAlign: value })
  })
  if (changed) {
    refreshHistory()
    status.value = 'Label typography updated.'
  }
}

function commitLabelTypographySize(event: Event): void {
  const label = selectedNameLabel.value
  if (!label || !selectedLabelUsesCustomDisplay.value) return
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  if (!Number.isFinite(parsed)) return
  let changed = false
  edits().execute((draft) => {
    changed = setLabelTypography(draft, label.id, { fontSize: parsed })
  })
  if (changed) {
    refreshHistory()
    status.value = 'Label font size updated.'
  }
}

function resetLabelTypographyAction(): void {
  const label = selectedNameLabel.value
  if (!label || !selectedLabelUsesCustomDisplay.value) return
  let changed = false
  edits().execute((draft) => {
    changed = resetLabelTypography(draft, label.id)
  })
  if (changed) {
    refreshHistory()
    status.value = 'Label typography reset.'
  }
}

function commitBlockTypographyAlign(event: Event): void {
  const block = oneBlock.value
  if (!block || !block.displayText?.trim()) return
  const select = event.target as HTMLSelectElement
  const value = select.value as TextAlign
  let changed = false
  edits().execute((draft) => {
    changed = setBlockTypography(draft, block.id, { textAlign: value })
  })
  if (changed) {
    refreshHistory()
    status.value = 'Block typography updated.'
  }
}

function commitBlockTypographySize(event: Event): void {
  const block = oneBlock.value
  if (!block || !block.displayText?.trim()) return
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  if (!Number.isFinite(parsed)) return
  let changed = false
  edits().execute((draft) => {
    changed = setBlockTypography(draft, block.id, { fontSize: parsed })
  })
  if (changed) {
    refreshHistory()
    status.value = 'Block font size updated.'
  }
}

function resetBlockTypographyAction(): void {
  const block = oneBlock.value
  if (!block || !block.displayText?.trim()) return
  let changed = false
  edits().execute((draft) => {
    changed = resetBlockTypography(draft, block.id)
  })
  if (changed) {
    refreshHistory()
    status.value = 'Block typography reset.'
  }
}

function commitBlockTextFormat(event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const value = (event.target as HTMLSelectElement).value
  const format = value === 'latex' ? 'latex' : value === 'markdown' ? 'markdown' : 'plain'
  if (blockTextFormat(block) === format) return
  edits().execute((draft) => setBlockTextFormat(draft, block.id, format))
  refreshHistory()
  status.value =
    format === 'latex' ? 'Display format: LaTeX.' : format === 'markdown' ? 'Display format: Markdown.' : 'Display format: Plain Text.'
}

function commitSegmentLabelsVisible(event: Event): void {
  const segmentId = selectedSegment.value
  if (!segmentId) return
  const input = event.target as HTMLInputElement
  const visible = input.checked
  const labels = nameLabelsForSegment(segmentId)
  if (labels.length === 0) return
  const currently = labels.some((label) => label.visible !== false)
  if (currently === visible) return
  edits().execute((draft) => {
    setSegmentLabelsVisible(draft, segmentId, visible)
  })
  refreshHistory()
  input.blur()
  status.value = visible ? 'Wire label shown.' : 'Wire label hidden.'
}

function commitNumber(field: 'x' | 'y' | 'width' | 'height', event: Event): void {
  const block = oneBlock.value
  if (!block) return
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(value)) return
  edits().execute((draft) => setBlockFields(draft, block.id, { [field]: value }))
  refreshHistory()
  status.value = 'Block updated.'
}

function clientToWorld(event: Pick<PointerEvent, 'clientX' | 'clientY'>): Point {
  const rect = stageEl.value?.getBoundingClientRect()
  return {
    x: (event.clientX - (rect?.left ?? 0) - viewport.value.x) / viewport.value.zoom,
    y: (event.clientY - (rect?.top ?? 0) - viewport.value.y) / viewport.value.zoom,
  }
}

/**
 * Wire hit strokes (12px) sit above Vue Flow nodes and cover port marks at endpoints (C3).
 * Prefer starting a port drag when the pointer is near a port.
 */
function portNearWorld(point: Point, reach = 14): { blockId: string; portId: string } | null {
  let best: { blockId: string; portId: string; dist: number } | null = null
  for (const port of doc.value.ports) {
    const at = portAnchor(doc.value, port.id)
    if (!at) continue
    const dist = Math.hypot(at.x - point.x, at.y - point.y)
    if (dist <= reach && (!best || dist < best.dist)) best = { blockId: port.blockId, portId: port.id, dist }
  }
  return best ? { blockId: best.blockId, portId: best.portId } : null
}

function isCanvasDrawingTool(current: EditorTool): boolean {
  return current === 'wire' || current === 'port' || current === 'freehand' || current === 'graphic'
}

/** World-SVG children that own their own pointer handlers — stage must not steal these. */
const WORLD_OWNED_INTERACTIVE =
  'svg.world .bend, svg.world .bend-hit, svg.world .free-end, svg.world .free-end-hit, svg.world .ink, svg.world .graphic-path-hit, svg.world .graphic-vertex-hit, svg.world .graphic-path-resize-hit, svg.world .stroke-resize-hit, svg.world .hit, svg.world .junction, svg.world .label-group, svg.world .label-hit'

function isVueFlowEmptyCanvasTarget(target: Element): boolean {
  if (target.closest(`.vue-flow__node, .props, .palette, button, input, select, textarea, ${WORLD_OWNED_INTERACTIVE}`)) return false
  return Boolean(target.closest('.vue-flow__pane, .vue-flow__viewport'))
}

function shouldRouteStageCanvasPointer(event: PointerEvent): boolean {
  if (event.button !== 0 || shouldBeginViewPan(event.button, spaceHeld.value)) return false
  if (!isCanvasDrawingTool(tool.value)) return false
  const target = event.target
  if (!(target instanceof Element)) return false
  if (target.closest(WORLD_OWNED_INTERACTIVE)) return false
  if (target.closest('svg.world')) return true
  return isVueFlowEmptyCanvasTarget(target)
}

function shouldRouteStageCanvasPointerMove(event: PointerEvent): boolean {
  if (!isCanvasDrawingTool(tool.value) || marquee.value || viewPan) return false
  const target = event.target
  if (!(target instanceof Element)) return false
  if (target.closest(WORLD_OWNED_INTERACTIVE)) return false
  if (target.closest('svg.world')) return true
  return isVueFlowEmptyCanvasTarget(target)
}

function resolveWirePointerHit(hit: SnapHit): SnapHit | { refused: string } {
  if (!wireDraft.value && hit.kind === 'end') {
    if (!isFreeEndContinuationStart(doc.value, hit)) return { refused: 'This endpoint cannot continue.' }
    const exact = freeEndContinuationHit(doc.value, hit.segmentId, hit.which)
    return exact ?? hit
  }
  return snapFreeHit(hit)
}

function applyWirePointerHit(event: PointerEvent, hit: ReturnType<typeof snapFreeHit>): void {
  if (wireDraft.value && hit.kind === 'free') {
    const stamp = { t: performance.now(), x: event.clientX, y: event.clientY }
    const doubled = isDoublePress(wireFreePress, stamp) || event.detail >= 2
    wireFreePress = stamp
    if (doubled) {
      finishWireStubAt(hit.point)
      return
    }
  } else {
    wireFreePress = null
  }
  const step = wireClick(wireDraft.value, hit)
  if (step.commit) acceptWire(step.commit)
  else {
    wireDraft.value = step.draft
    status.value = step.message
  }
}

function handleCanvasPointerDown(event: PointerEvent, captureTarget: Element | null): void {
  lastPointerClient = { x: event.clientX, y: event.clientY }
  if (event.button === 0 && !(event.target instanceof Element && event.target.closest('.props, .palette'))) {
    focusDiagramSurface()
  }
  if (shouldBeginViewPan(event.button, spaceHeld.value)) {
    beginViewPan(event)
    return
  }
  if (event.button !== 0) return
  if (tool.value === 'port') {
    const hit = nearestBlockBorder(doc.value.blocks, clientToWorld(event), activeSnapEnabled(), portReach(), activeSnapSpacing())
    portPreview.value = hit
    if (!hit) {
      status.value = 'Choose a point on a block edge.'
      return
    }
    confirmPort(hit)
    return
  }
  if (tool.value === 'wire') {
    const world = clientToWorld(event)
    const resolved = resolveWirePointerHit(snapTarget(doc.value, world))
    if ('refused' in resolved) {
      status.value = resolved.refused
      return
    }
    applyWirePointerHit(event, resolved)
    return
  }
  if (tool.value === 'graphic') {
    applyGraphicPathPointerHit(event)
    captureTarget?.setPointerCapture?.(event.pointerId)
    return
  }
  if (tool.value !== 'freehand') return
  status.value = 'Drawing.'
  const point = clientToWorld(event)
  drawing.value = [{ ...point, pressure: event.pressure || 0.5 }]
  captureTarget?.setPointerCapture?.(event.pointerId)
}

/** Capture phase — Vue Flow pane would otherwise consume empty-canvas hits below the transformed world SVG. */
function onStageCanvasPointerDownCapture(event: PointerEvent): void {
  if (!shouldRouteStageCanvasPointer(event)) return
  handleCanvasPointerDown(event, event.currentTarget instanceof Element ? event.currentTarget : null)
  event.preventDefault()
  event.stopPropagation()
}

function onStagePointerDown(event: PointerEvent): void {
  if (!allowMarquee(tool.value, spaceHeld.value, event.button) || marquee.value) return
  focusDiagramSurface()
  const start = clientToWorld(event)
  if (event.altKey && selectionDomain.value === 'blocks') {
    const lockedId = blockIdAtPoint(doc.value, start, { lockedOnly: true })
    if (lockedId) {
      selected.value = new Set([lockedId])
      selectedPort.value = null
      selectedSegment.value = null
      clearStrokeSelection()
      clearGraphicPathSelection()
      return
    }
  }
  const target = event.target
  if (!(target instanceof Element)) return
  if (
    target.closest(
      '.vue-flow__node, .bend, .bend-hit, .free-end, .free-end-hit, .ink, .graphic-path-hit, .graphic-vertex-hit, .graphic-path-resize-hit, .stroke-resize-hit, .hit, .junction, .label-group, .label-hit, .props, button, input',
    )
  )
    return
  marquee.value = {
    x: start.x,
    y: start.y,
    width: 0,
    height: 0,
    shift: event.shiftKey,
    alt: explicitLockedSelectionRequested(event.altKey),
  }
}

function onStageAuxMouseDown(event: MouseEvent): void {
  // Prevent the browser auto-scroll / paste affordance on middle click so Vue Flow can pan.
  if (event.button === 1) event.preventDefault()
}

function onStagePointerMove(event: PointerEvent): void {
  if (drawing.value || graphicPathDraft.value || (wireDraft.value && tool.value === 'wire')) {
    onPointerMove(event)
    return
  }
  if (shouldRouteStageCanvasPointerMove(event)) {
    onPointerMove(event)
    return
  }
  if (!marquee.value) return
  const point = clientToWorld(event)
  marquee.value = { ...marquee.value, width: point.x - marquee.value.x, height: point.y - marquee.value.y }
}

function onStagePointerUp(event: PointerEvent): void {
  if (drawing.value) {
    onPointerUp(event)
    return
  }
  const box = marquee.value
  if (!box) return
  marquee.value = null
  if (Math.abs(box.width) < 4 && Math.abs(box.height) < 4) {
    if (!box.shift) {
      universalSelection.clearCanonical()
      selectedPort.value = null
      selectedSegment.value = null
      setGraphicPathObjectEdit()
    }
    return
  }
  commitUniversalMarquee(box)
}

function clearWireDraft(): void {
  wireDraft.value = null
  wireFreePress = null
}

function acceptWire(commit: { points: Point[]; start: Parameters<typeof commitWire>[2]; end: Parameters<typeof commitWire>[3] }): void {
  const probe = probeWire(doc.value, commit.start, commit.end)
  if (!probe.ok) {
    clearWireDraft()
    status.value = probe.reason
    return
  }
  let createdNet = probe.createdNet
  let netId = probe.netId
  let createdSegmentId = ''
  edits().execute((draft) => {
    const result = commitWire(draft, commit.points, commit.start, commit.end)
    if (result.ok) {
      createdNet = result.createdNet
      netId = result.netId
      createdSegmentId = result.segmentId
    }
  })
  clearWireDraft()
  refreshHistory()
  if (createdSegmentId) focusSegmentSelection(createdSegmentId)
  const netName = doc.value.nets.find((item) => item.id === netId)?.name
  status.value = createdNet
    ? `New net${netName ? ` "${netName}"` : ''}.`
    : `Wire on net${netName ? ` "${netName}"` : ''}.`
}

/** Finish an open stub on free space (S5a). Prefer this over PointerEvent.detail. */
function finishWireStubAt(world: Point): void {
  const draft = wireDraft.value
  if (!draft) return
  // P4a: free tip snaps; connectivity hits never reach this path.
  acceptWire(finishFree(draft, gridSnapPoint(world), { fromBeforeLastFreeBend: true }))
}

/** S5a.1: pop one drawing step, or cancel when only the start anchor remains. */
function applyWireStepUndo(): void {
  const draft = wireDraft.value
  if (!draft) return
  wireFreePress = null
  const step = undoWireStep(draft)
  if (step.cancelled || !step.draft) {
    clearWireDraft()
    status.value = 'Wire cancelled.'
    return
  }
  wireDraft.value = step.draft
  status.value = step.message
}

function cancelWireDraftEntirely(): void {
  clearWireDraft()
  status.value = 'Wire cancelled.'
}

/** Native dblclick backup — fires after the second click when pointerdown timing missed. */
function onWorldDblClick(event: MouseEvent): void {
  if (tool.value !== 'wire' || !wireDraft.value || event.button !== 0) return
  event.preventDefault()
  const world = clientPointToWorld(event.clientX, event.clientY)
  const hit = snapTarget(doc.value, world)
  if (hit.kind !== 'free') return
  finishWireStubAt(world)
}

function onPointerDown(event: PointerEvent): void {
  const captureTarget = event.currentTarget instanceof Element ? event.currentTarget : null
  handleCanvasPointerDown(event, captureTarget)
}

function onPointerMove(event: PointerEvent): void {
  lastPointerClient = { x: event.clientX, y: event.clientY }
  if (moveViewPan(event)) return
  const point = clientToWorld(event)
  if (tool.value === 'port') {
    portPreview.value = nearestBlockBorder(doc.value.blocks, point, activeSnapEnabled(), portReach(), activeSnapSpacing())
    return
  }
  if (tool.value === 'wire') wireHover.value = wireHoverFromWorld(point)
  if (graphicPathDraft.value) graphicPathCursor.value = gridSnapPoint(point)
  if (drawing.value) {
    drawing.value = [...drawing.value, { ...point, pressure: event.pressure || 0.5 }]
    return
  }
  if (gestureLatch.isClosing) return
  if (junctionDrag) {
    const dragState = junctionDrag
    // P4a: snap during preview so release does not jump.
    const x = snapValue(dragState.originX + point.x - dragState.pointer.x, activeSnapEnabled(), activeSnapSpacing())
    const y = snapValue(dragState.originY + point.y - dragState.pointer.y, activeSnapEnabled(), activeSnapSpacing())
    edits().preview((draft) => moveJunction(draft, dragState.id, x, y))
    return
  }
  if (freeEndDrag) {
    const dragState = freeEndDrag
    const target = freeEndTargetAt(point, dragState)
    freeEndSnapPort.value = target.port
      ? { portId: target.port.portId, allow: target.port.allow, x: target.point.x, y: target.point.y }
      : null
    edits().preview((draft) => placeFreeEnd(draft, dragState.segmentId, dragState.which, target.point))
    return
  }
  if (spanDrag) {
    const dragState = spanDrag
    const delta = dragState.horizontal ? point.y - dragState.pointer.y : point.x - dragState.pointer.x
    edits().preview((draft) => placeSpan(draft, dragState.segmentId, dragState.edge, dragState.origin + delta))
    return
  }
  if (!bendDrag) return
  const dragState = bendDrag
  const dx = point.x - dragState.originX
  const dy = point.y - dragState.originY
  if (!dragState.axis) {
    if (Math.hypot(dx, dy) < 2) return
    dragState.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
  }
  // P4a/P4b: preview-snap bend axis; commit keeps preview geometry.
  if (dragState.axis === 'x') {
    const coord = snapValue(dragState.originX + dx, activeSnapEnabled(), activeSnapSpacing())
    edits().preview((draft) => placeSpan(draft, dragState.segmentId, dragState.xEdge, coord))
  } else {
    const coord = snapValue(dragState.originY + dy, activeSnapEnabled(), activeSnapSpacing())
    edits().preview((draft) => placeSpan(draft, dragState.segmentId, dragState.yEdge, coord))
  }
}

function onPointerUp(event: PointerEvent): void {
  if (endViewPan(event)) return
  if (drawing.value) {
    const points = drawing.value
    drawing.value = null
    let strokeId: string | null = null
    edits().execute((draft) => {
      strokeId = addStroke(draft, points)?.id ?? null
    })
    selected.value = new Set()
    selectedPort.value = null
    selectedSegment.value = null
    if (strokeId) focusStrokeSelection([strokeId])
    else clearStrokeSelection()
    preview.value = null
    refreshHistory()
    status.value = strokeId ? 'Stroke stored. Convert does not create a net until you confirm.' : 'Stroke ignored.'
    return
  }
  if (junctionDrag) {
    if (gestureLatch.isClosing) {
      junctionDrag = null
      return
    }
    junctionDrag = null
    commitDocumentGesture()
    status.value = 'Junction moved.'
    return
  }
  if (freeEndDrag) {
    if (gestureLatch.isClosing) {
      freeEndDrag = null
      return
    }
    const dragState = freeEndDrag
    const world = clientToWorld(event)
    const target = freeEndTargetAt(world, dragState)
    freeEndDrag = null
    freeEndSnapPort.value = null
    if (target.port && !target.port.allow) {
      cancelActiveDocumentGesture(target.port.reason)
      return
    }
    let connected = false
    commitDocumentGesture((draft) => {
      const outcome = connectFreeEnd(draft, dragState.segmentId, dragState.which, world, gridSnapPoint)
      if (outcome.ok && target.port?.allow) connected = true
    })
    status.value = connected ? 'Wire connected to port.' : 'Free end moved.'
    return
  }
  if (spanDrag) {
    if (gestureLatch.isClosing) {
      spanDrag = null
      return
    }
    const dragState = spanDrag
    spanDrag = null
    commitDocumentGesture((draft) => {
      if (!activeSnapEnabled()) return
      const spacing = activeSnapSpacing()
      const segment = draft.segments.find((item) => item.id === dragState.segmentId)
      const point = segment?.points[dragState.edge]
      if (!point) return
      const coord = dragState.horizontal ? snapValue(point.y, true, spacing) : snapValue(point.x, true, spacing)
      placeSpan(draft, dragState.segmentId, dragState.edge, coord)
    })
    status.value = 'Segment moved.'
    return
  }
  if (!bendDrag) return
  if (gestureLatch.isClosing) {
    bendDrag = null
    return
  }
  bendDrag = null
  commitDocumentGesture()
  status.value = 'Bend moved.'
}

function onPointerCancel(event: PointerEvent): void {
  if (endViewPan(event)) return
  if (drawing.value) {
    drawing.value = null
    status.value = 'Stroke cancelled.'
    return
  }
  if (bendDrag || spanDrag || freeEndDrag || junctionDrag || edits().isGesturing) {
    cancelActiveDocumentGesture('Gesture cancelled.')
  }
}

function onLostPointerCapture(): void {
  // View-pan capture end must not cancel an open wire draft.
  if (viewPan) {
    viewPan = null
    return
  }
  // Expected after a normal commit that released capture — latch ignores duplicates.
  // Do not cancel on isGesturing alone: deferred commit clears UI drag state first (label/resize/port).
  if (gestureLatch.isClosing) return
  if (bendDrag || spanDrag || freeEndDrag || junctionDrag || resizeDrag || portDrag || labelDrag || displayTextDrag || nameDrag) {
    cancelActiveDocumentGesture('Gesture cancelled.')
  }
}

function startBend(segmentId: string, pointIndex: number, event: PointerEvent): void {
  event.stopPropagation()
  const segment = doc.value.segments.find((item) => item.id === segmentId)
  const point = segment?.points[pointIndex]
  const previous = segment?.points[pointIndex - 1]
  if (!segment || !point || !previous) return
  const previousHorizontal = Math.abs(previous.y - point.y) <= Math.abs(previous.x - point.x)
  bendDrag = {
    segmentId,
    xEdge: previousHorizontal ? pointIndex : pointIndex - 1,
    yEdge: previousHorizontal ? pointIndex - 1 : pointIndex,
    originX: point.x,
    originY: point.y,
    axis: null,
  }
  focusSegmentSelection(segmentId)
  if (edits().isGesturing) cancelActiveDocumentGesture()
  beginDocumentGesture()
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
}

function onSpanDown(segmentId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0) return
  event.stopPropagation()
  const segment = doc.value.segments.find((item) => item.id === segmentId)
  if (!segment) return
  if (mergeFrom.value) {
    if (segment.netId === mergeFrom.value) {
      status.value = 'That is the same net.'
      return
    }
    const keep = mergeFrom.value
    const drop = segment.netId
    edits().execute((draft) => {
      mergeNets(draft, keep, drop)
    })
    mergeFrom.value = null
    refreshHistory()
    status.value = 'Nets merged. The first name is kept.'
    return
  }
  const world = clientToWorld(event)
  // D5b.4a C3: wire hit overlay steals pointerdown from wired ports — hand off to port drag.
  const nearPort = portNearWorld(world, Math.max(12, 16 / Math.max(viewport.value.zoom, 0.25)))
  if (nearPort) {
    onPortDown(nearPort.blockId, nearPort.portId, event)
    return
  }
  const hit = snapTarget(doc.value, world)
  // S5b: free-end hit must not fall through to span edge 0 (port dogleg / jump).
  if (hit.kind === 'end' && hit.segmentId === segmentId) {
    startFreeEnd(segmentId, hit.which, event)
    return
  }
  const freeWhich = freeEndNear(segment, world, Math.max(10, 14 / Math.max(viewport.value.zoom, 0.25)))
  if (freeWhich) {
    startFreeEnd(segmentId, freeWhich, event)
    return
  }
  const edge = hit.kind === 'segment' && hit.segmentId === segmentId ? hit.edge : 0
  const from = segment.points[edge]
  const to = segment.points[edge + 1]
  if (!from || !to) return
  const horizontal = Math.abs(from.y - to.y) <= Math.abs(from.x - to.x)
  focusSegmentSelection(segmentId)
  selectedEdge.value = edge
  spanDrag = { segmentId, edge, horizontal, origin: horizontal ? from.y : from.x, pointer: world }
  if (edits().isGesturing) cancelActiveDocumentGesture()
  beginDocumentGesture()
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
}

function freeEndNear(segment: { start: { kind: string; x?: number; y?: number }; end: { kind: string; x?: number; y?: number } }, world: Point, reach: number): 'start' | 'end' | null {
  let best: { which: 'start' | 'end'; dist: number } | null = null
  if (segment.start.kind === 'free' && typeof segment.start.x === 'number' && typeof segment.start.y === 'number') {
    const dist = Math.hypot(segment.start.x - world.x, segment.start.y - world.y)
    if (dist <= reach) best = { which: 'start', dist }
  }
  if (segment.end.kind === 'free' && typeof segment.end.x === 'number' && typeof segment.end.y === 'number') {
    const dist = Math.hypot(segment.end.x - world.x, segment.end.y - world.y)
    if (dist <= reach && (!best || dist < best.dist)) best = { which: 'end', dist }
  }
  return best?.which ?? null
}

function onFreeEndDown(segmentId: string, which: 'start' | 'end', event: PointerEvent): void {
  if (event.button !== 0) return
  if (tool.value === 'wire') {
    event.stopPropagation()
    focusDiagramSurface()
    if (edits().isGesturing) cancelActiveDocumentGesture()
    const hit = freeEndContinuationHit(doc.value, segmentId, which)
    if (!hit) {
      status.value = 'This endpoint cannot continue.'
      return
    }
    applyWirePointerHit(event, hit)
    return
  }
  if (tool.value !== 'select') return
  startFreeEnd(segmentId, which, event)
}

function startFreeEnd(segmentId: string, which: 'start' | 'end', event: PointerEvent): void {
  event.stopPropagation()
  focusSegmentSelection(segmentId)
  freeEndSnapPort.value = null
  freeEndDrag = { segmentId, which }
  if (edits().isGesturing) cancelActiveDocumentGesture()
  beginDocumentGesture()
  const at = {
    x: snapValue(clientToWorld(event).x, activeSnapEnabled(), activeSnapSpacing()),
    y: snapValue(clientToWorld(event).y, activeSnapEnabled(), activeSnapSpacing()),
  }
  edits().preview((draft) => placeFreeEnd(draft, segmentId, which, at))
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
}

function onJunctionDown(junctionId: string, event: PointerEvent): void {
  event.stopPropagation()
  const junction = doc.value.junctions.find((item) => item.id === junctionId)
  if (!junction) return
  junctionDrag = { id: junctionId, originX: junction.x, originY: junction.y, pointer: clientToWorld(event) }
  if (edits().isGesturing) cancelActiveDocumentGesture()
  beginDocumentGesture()
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
}

function commitNetName(event: Event): void {
  const net = selectedNet.value
  if (!net) return
  const input = event.target as HTMLInputElement
  const candidate = input.value.trim()
  if (!candidate) {
    input.value = net.name
    status.value = 'Wire name cannot be empty.'
    return
  }
  if (candidate === net.name) {
    input.value = net.name
    return
  }
  let renamed = ''
  let joined = false
  let keptId = net.id
  let refused = ''
  edits().execute((draft) => {
    const outcome = renameNet(draft, net.id, candidate)
    if (!outcome.ok) {
      refused = outcome.reason
      return
    }
    renamed = outcome.name
    joined = outcome.joined
    keptId = outcome.netId
  })
  refreshHistory()
  if (refused || !renamed) {
    input.value = selectedNet.value?.name ?? net.name
    status.value = refused || 'Rename failed.'
    return
  }
  if (joined) {
    const still = doc.value.segments.find((segment) => segment.netId === keptId)
    selectedSegment.value = still?.id ?? selectedSegment.value
    status.value = `Joined into "${renamed}" (one net).`
  } else {
    status.value = `Wire renamed to "${renamed}".`
  }
}

function mergeSelectedByName(): void {
  const net = selectedNet.value
  if (!net) return
  let keptId = net.id
  let merged = 0
  edits().execute((draft) => {
    const outcome = mergeNetsByName(draft, net.name)
    if (!outcome.ok) {
      status.value = outcome.reason
      return
    }
    keptId = outcome.keptId
    merged = outcome.merged
  })
  refreshHistory()
  if (merged === 0) {
    status.value = 'No other nets share this name.'
    return
  }
  const still = doc.value.segments.find((segment) => segment.netId === keptId)
  selectedSegment.value = still?.id ?? null
  status.value = `Merged ${merged + 1} nets named "${net.name}" into one.`
}

function addLabel(): void {
  const segmentId = selectedSegment.value
  if (!segmentId) return
  if (nameLabelsForSegment(segmentId).length > 0) {
    status.value = 'This segment already has a name label.'
    return
  }
  edits().execute((draft) => addNameLabel(draft, segmentId, selectedEdge.value, 16, 14))
  refreshHistory()
  status.value = 'Name label added.'
}

/** P5b: delete the visual name-label instance(s) on the selected segment. Net unchanged. */
function removeSelectedNameLabel(): void {
  const segmentId = selectedSegment.value
  if (!segmentId) return
  if (nameLabelsForSegment(segmentId).length === 0) return
  let removed = false
  edits().execute((draft) => {
    removed = removeSegmentNameLabels(draft, segmentId)
  })
  refreshHistory()
  status.value = removed ? 'Name label removed.' : 'No name label to remove.'
}

/** P5a: clear free shift; restore default normal offset on the current attachment. */
function resetSelectedLabelPosition(): void {
  const segmentId = selectedSegment.value
  if (!segmentId) return
  const labels = nameLabelsForSegment(segmentId)
  if (labels.length === 0) return
  let changed = false
  edits().execute((draft) => {
    for (const label of labels) {
      if (resetLabelPosition(draft, label.id)) changed = true
    }
  })
  refreshHistory()
  status.value = changed ? 'Label position reset.' : 'Label already at default position.'
}

/** A2-P2: inherit net name vs custom display text (one history entry on change). */
function commitLabelDisplayMode(event: Event): void {
  const label = selectedNameLabel.value
  if (!label) return
  const mode = (event.target as HTMLSelectElement).value
  if (mode === 'net') {
    let changed = false
    edits().execute((draft) => {
      changed = setLabelDisplayText(draft, label.id, null)
    })
    refreshHistory()
    if (changed) status.value = 'Label shows the net name.'
    return
  }
  if (mode === 'custom' && !selectedLabelUsesCustomDisplay.value) {
    const seed = selectedNet.value?.name ?? 'label'
    edits().execute((draft) => {
      setLabelDisplayText(draft, label.id, seed)
    })
    refreshHistory()
    status.value = 'Custom display label.'
  }
}

function commitLabelTextFormat(event: Event): void {
  const label = selectedNameLabel.value
  if (!label || !selectedLabelUsesCustomDisplay.value) return
  const value = (event.target as HTMLSelectElement).value
  const format: LabelTextFormat = value === 'latex' ? 'latex' : value === 'markdown' ? 'markdown' : 'plain'
  let changed = false
  edits().execute((draft) => {
    changed = setLabelTextFormat(draft, label.id, format)
  })
  refreshHistory()
  if (changed) {
    status.value =
      format === 'latex' ? 'Display format: LaTeX.' : format === 'markdown' ? 'Display format: Markdown.' : 'Display format: Plain Text.'
  }
}

function commitLabelDisplayText(event: Event): void {
  const label = selectedNameLabel.value
  if (!label) return
  const input = event.target as HTMLInputElement
  const next = input.value
  let changed = false
  edits().execute((draft) => {
    changed = setLabelDisplayText(draft, label.id, next)
  })
  refreshHistory()
  if (!changed) {
    input.value = selectedLabelDisplayText.value
    return
  }
  status.value = selectedLabelUsesCustomDisplay.value ? 'Display label updated.' : 'Label shows the net name.'
}

function labelHitRadius(label: { fontSize: number | null; math: MathRenderResult | null }): number {
  const base = label.fontSize ? Math.max(8, label.fontSize) : 12
  const math = label.math
  if (!math || !math.ok) return base
  return Math.max(base, Math.min(48, Math.max(math.width, math.height) * 0.5))
}

const selectedSegmentHasLabelShift = computed(() => {
  const segmentId = selectedSegment.value
  if (!segmentId) return false
  return nameLabelsForSegment(segmentId).some((label) => {
    if (label.anchor.kind !== 'segment') return false
    if (label.anchor.shift) return true
    return label.anchor.offset !== 14
  })
})

function beginMerge(): void {
  const net = selectedNet.value
  if (!net) return
  mergeFrom.value = net.id
  status.value = 'Click a segment of the other net. Escape cancels.'
}

function routeSelected(routed: 'manual' | 'auto'): void {
  const segmentId = selectedSegment.value
  if (!segmentId) return
  edits().execute((draft) => setRouted(draft, segmentId, routed))
  refreshHistory()
  status.value = routed === 'auto' ? 'This segment may be routed automatically.' : 'This segment stays manual.'
}

function convertSelected(): void {
  if (selectedStrokeIds.value.size !== 1) {
    status.value = 'Select exactly one freehand stroke to convert.'
    return
  }
  const strokeId = [...selectedStrokeIds.value][0]!
  const stroke = doc.value.strokes.find((item) => item.id === strokeId)
  if (!stroke) {
    status.value = 'Select a freehand stroke first.'
    return
  }
  if (stroke.locked) {
    status.value = 'Locked freehand strokes cannot be converted.'
    return
  }
  const result = orthogonalize(stroke.points)
  if (!result.ok) {
    preview.value = null
    status.value = result.reason
    return
  }
  preview.value = result.points
  status.value = 'Preview only. The stroke is still there. Confirm to create a wire.'
}

function confirmPreview(): void {
  if (!preview.value) return
  if (selectedStrokeIds.value.size !== 1) {
    status.value = 'Select exactly one freehand stroke to convert.'
    return
  }
  const strokeId = [...selectedStrokeIds.value][0]!
  const stroke = doc.value.strokes.find((item) => item.id === strokeId)
  if (stroke?.locked) {
    status.value = 'Locked freehand strokes cannot be converted.'
    return
  }
  const points = preview.value
  edits().execute((draft) => adoptWire(draft, points, strokeId))
  preview.value = null
  clearStrokeSelection()
  refreshHistory()
  status.value = 'Wire created from the sketch. The original stroke was kept until this confirmation.'
}

function undo(): void {
  symbolEditor.value?.abandonGesture()
  if (
    edits().isGesturing ||
    resizeDrag ||
    portDrag ||
    drag ||
    bendDrag ||
    spanDrag ||
    freeEndDrag ||
    junctionDrag ||
    labelDrag ||
    displayTextDrag ||
    nameDrag ||
    graphicPathBodyDrag ||
    graphicPathVertexDrag ||
    graphicPathResizeDrag ||
    strokeBodyDrag ||
    strokeResizeDrag ||
    mixedBodyDrag
  ) {
    // First Undo during a gesture only cancels — no history step.
    cancelActiveDocumentGesture('Gesture cancelled.')
    preview.value = null
    return
  }
  releaseGesture()
  edits().undo()
  preview.value = null
  extractPlan.value = null
  expandPlan.value = null
  closeOpenAs()
  stabilizePath()
  refreshHistory()
  status.value = 'Undone.'
}

function redo(): void {
  symbolEditor.value?.abandonGesture()
  if (edits().isGesturing || resizeDrag || portDrag || drag || bendDrag || spanDrag || freeEndDrag || junctionDrag || labelDrag || displayTextDrag || nameDrag) {
    // D5b.4: redo refuses while gesturing; history and gesture stay as they are.
    void actionForRedoWhileGesturing()
    status.value = 'Finish or cancel the drag before redo.'
    return
  }
  releaseGesture()
  edits().redo()
  preview.value = null
  extractPlan.value = null
  expandPlan.value = null
  closeOpenAs()
  stabilizePath()
  refreshHistory()
  status.value = 'Redone.'
}

function download(filename: string, text: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const exportSvgBusy = ref(false)

function sanitizeExportFilename(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
  return (cleaned.length > 0 ? cleaned : 'diagram').slice(0, 96)
}

function activeSheetExportBasename(): string {
  const current = project.value
  if (current && navigation.value) {
    const label = sheetTabLabelForDocument(current, navigation.value)
    return sanitizeExportFilename(`${current.name} ${label}`)
  }
  return sanitizeExportFilename(doc.value.id)
}

async function exportActiveSheetSvg(background: 'white' | 'transparent'): Promise<void> {
  if (exportSvgBusy.value) return
  exportSvgBusy.value = true
  try {
    const sheet = doc.value
    const current = project.value
    const beforeProject = current ? serializeProject(current) : null
    const beforeDoc = serialize(sheet)
    const result = await exportSheetSvg(sheet, current, {
      padding: 20,
      background,
      idPrefix: `dlEx${createId('ex')}`,
    })
    const afterDoc = serialize(sheet)
    if (afterDoc !== beforeDoc) {
      status.value = 'Export aborted — the document changed during export.'
      return
    }
    if (current && beforeProject && serializeProject(current) !== beforeProject) {
      status.value = 'Export aborted — the project changed during export.'
      return
    }
    const warnings = result.diagnostics.filter((item) => item.severity === 'warning')
    const filename = `${activeSheetExportBasename()}${background === 'transparent' ? ' (transparent)' : ''}.svg`
    download(filename, result.svg, 'image/svg+xml;charset=utf-8')
    if (warnings.length > 0) {
      status.value = `SVG exported with ${warnings.length} warning(s): ${warnings.map((item) => item.message).join(' · ')}`
    } else {
      status.value = `Exported ${filename}.`
    }
  } catch (error) {
    status.value = error instanceof Error ? error.message : 'SVG export failed.'
  } finally {
    exportSvgBusy.value = false
  }
}

function exportActiveSheetSvgWhite(event: MouseEvent): void {
  const background = event.shiftKey ? 'transparent' : 'white'
  void exportActiveSheetSvg(background)
}

async function save(): Promise<void> {
  // D5b.4: cancel any open gesture so a preview is never marked saved.
  if (edits().isGesturing || resizeDrag || portDrag || drag || bendDrag || spanDrag || freeEndDrag || junctionDrag || labelDrag || displayTextDrag || nameDrag) {
    cancelActiveDocumentGesture()
  }
  const current = project.value
  if (current && transactions) {
    const snapshot = serializeProject(current)
    const savedProject = parseProject(snapshot)
    await projectStorage.save(savedProject)
    download(`${savedProject.id}.json`, snapshot)
    const live = project.value
    if (live && serializeProject(live) === snapshot) {
      transactions.markSaved()
      status.value = `Saved project ${savedProject.name}.`
    } else {
      status.value = `Saved project ${savedProject.name}. Later edits are still unsaved.`
    }
    refreshHistory()
    return
  }
  await storage.save(doc.value)
  download(jsonFileName(doc.value), serialize(doc.value))
  refreshHistory()
  status.value = `Saved ${doc.value.id}.`
}

async function reloadSaved(): Promise<void> {
  const current = project.value
  if (current) {
    try {
      const next = await projectStorage.load(current.id)
      const steps = navigation.value?.steps ?? []
      bindTransactions(next)
      extractPlan.value = null
      expandPlan.value = null
      showLocation(resolveLocation(next, steps).location, false, false)
      const resolved = resolveLocation(project.value ?? next, navigation.value?.steps ?? [])
      status.value = resolved.message ?? `Reloaded project ${next.name}.`
    } catch {
      status.value = 'This project is not saved yet.'
    }
    return
  }
  try {
    const next = await storage.load(doc.value.id)
    const audited = auditAssets(next.assets ?? [])
    if (!audited.ok) {
      status.value = audited.message
      return
    }
    openDocument(next, `Reloaded ${next.id}.`)
  } catch {
    status.value = 'This diagram is not saved yet.'
  }
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const text = await file.text()
    if (text.includes('"rootDocumentId"')) {
      const nextProject = parseProject(text)
      bindTransactions(nextProject)
      navPast.length = 0
      navFuture.length = 0
      viewMemory.clear()
      hierarchyOpenSelectionSnapshot = null
      expanded.value = []
      extractPlan.value = null
      expandPlan.value = null
      closeOpenAs()
      navigation.value = rootLocation(nextProject)
      resetSheetTabsForLocation(navigation.value)
      editingSymbol.value = null
      resetInteractionMode()
      universalSelection.clearCanonical()
      selectedPort.value = null
      selectedSegment.value = null
      rebindAfterProject()
      refreshHistory()
      const bounds = contentBounds(doc.value)
      frame.value = { mode: 'fit', x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, zoom: 1, token: (frame.value?.token ?? 0) + 1 }
      syncNav()
      status.value = `Loaded project ${nextProject.name}.`
      return
    }
    const next = await storage.importText(text)
    const audited = auditAssets(next.assets ?? [])
    if (!audited.ok) {
      status.value = audited.message
      return
    }
    const baseName = file.name.replace(/\.[^.]+$/i, '').trim() || diagramName(next) || 'Imported diagram'
    const wrapped = createProject(baseName, next)
    openInstalled(wrapped, `Loaded ${baseName}.`)
  } catch (error) {
    status.value = error instanceof Error ? error.message : 'Could not load the file.'
  }
}

function roundTrip(): string {
  const again = parseDocument(serialize(doc.value))
  const same =
    again.id === doc.value.id &&
    JSON.stringify(again.labels) === JSON.stringify(doc.value.labels) &&
    JSON.stringify(again.nets) === JSON.stringify(doc.value.nets) &&
    JSON.stringify(again.segments) === JSON.stringify(doc.value.segments) &&
    JSON.stringify(again.blocks) === JSON.stringify(doc.value.blocks) &&
    JSON.stringify(again.symbols) === JSON.stringify(doc.value.symbols) &&
    JSON.stringify(again.ports) === JSON.stringify(doc.value.ports)
  return same ? 'Round-trip kept ids, symbols, nets, and segments.' : 'Round-trip changed the document.'
}

function checkRoundTrip(): void {
  status.value = roundTrip()
}

/** Text fields only — checkboxes must not block document Undo (P1-Fix). */
function typingTarget(target: EventTarget | null): boolean {
  return isTextEditingTarget(target)
}

function focusDiagramSurface(): void {
  stageEl.value?.focus({ preventScroll: true })
}

function onEditorChromePointerDown(event: PointerEvent): void {
  const target = event.target
  if (!(target instanceof Element) || isTextEditingTarget(target)) return
  const host = event.currentTarget
  if (host instanceof HTMLElement) host.focus({ preventScroll: true })
}

function applySelectAllBlocks(): void {
  selectionDomain.value = 'blocks'
  clearGraphicPathSelection()
  selected.value = new Set(selectAllUnlockedBlockIds(doc.value.blocks))
  selectedPort.value = null
  selectedSegment.value = null
  clearStrokeSelection()
}

function clearIncidentalNativeTextSelection(): void {
  if (isTextEditingTarget(document.activeElement)) return
  const sel = window.getSelection()
  if (sel && !sel.isCollapsed) sel.removeAllRanges()
}

/** Capture phase — block browser Select All before default runs (OPT-4.0-A3-Fix1). */
function onKeySelectAllCapture(event: KeyboardEvent): void {
  if (!isSelectAllChord(event.key, event.ctrlKey || event.metaKey)) return
  const action = selectAllKeyboardAction(resolveSelectAllKeyboardZone(document.activeElement))
  if (action === 'native') return
  event.preventDefault()
  event.stopPropagation()
  if (action !== 'diagram-blocks') return
  const gestureBlocked = blockSelectAllBlockedByGesture(
    edits().isGesturing,
    Boolean(
      resizeDrag ||
        portDrag ||
        drag ||
        bendDrag ||
        spanDrag ||
        freeEndDrag ||
        junctionDrag ||
        labelDrag ||
        displayTextDrag ||
        nameDrag ||
        strokeBodyDrag ||
        strokeResizeDrag ||
        graphicPathBodyDrag ||
        graphicPathVertexDrag ||
        graphicPathResizeDrag,
    ),
  )
  if (generalDiagramObjectSelectAllActive()) {
    if (gestureBlocked) return
    applyUniversalSelectAll()
    return
  }
  if (gestureBlocked) return
  if (graphicPathEditMode.value === 'vertex') {
    selectAllUnlockedGraphicPathIds()
    return
  }
  if (selectionDomain.value === 'strokes') {
    selectAllUnlockedStrokeIds()
    return
  }
  if (selectionDomain.value === 'graphicPaths') {
    selectAllUnlockedGraphicPathIds()
    return
  }
  applySelectAllBlocks()
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (mixedKindClickPending) {
      clearMixedKindClickPending()
      return
    }
    // Overlays / symbol polygon draft consume Esc before the Select stack (D5c.2).
    if (preferencesOpen.value) {
      preferencesOpen.value = false
      return
    }
    if (openAsBlock.value || contextMenu.value) {
      dismissOpenAs()
      return
    }
    if (symbolEditor.value?.cancelDraft()) {
      status.value = 'Polygon cancelled.'
      return
    }
    if (graphicPathDraft.value) {
      cancelGraphicPathDraftEntirely()
      return
    }
    // S5a.1: wire draft owns Esc / Shift+Esc before the general cancel stack.
    const wireEsc = wireDrawingShortcut('Escape', Boolean(wireDraft.value), { shift: event.shiftKey })
    if (wireEsc === 'cancel-all') {
      cancelWireDraftEntirely()
      return
    }
    if (wireEsc === 'undo-step') {
      applyWireStepUndo()
      return
    }
    const hasTransient = Boolean(
      mergeFrom.value ||
        edits().isGesturing ||
        resizeDrag ||
        portDrag ||
        drag ||
        bendDrag ||
        spanDrag ||
        freeEndDrag ||
        junctionDrag ||
        labelDrag ||
        displayTextDrag ||
        nameDrag ||
        graphicPathBodyDrag ||
        graphicPathVertexDrag ||
        graphicPathResizeDrag ||
        strokeBodyDrag ||
        strokeResizeDrag ||
        mixedBodyDrag ||
        drawing.value,
    )
    const hasSelection =
      selected.value.size > 0 ||
      Boolean(selectedPort.value) ||
      Boolean(selectedSegment.value) ||
      hasStrokeSelection.value ||
      hasGraphicPathSelection.value
    if (
      !hasTransient &&
      graphicPathEditMode.value === 'vertex' &&
      selectedGraphicPathIds.value.size === 1 &&
      tool.value === 'select'
    ) {
      setGraphicPathObjectEdit()
      status.value = 'Object editing — resize handles.'
      return
    }
    const escape = nextEscapeAction(tool.value, hasTransient, hasSelection)
    if (escape === 'cancel') {
      if (mergeFrom.value) {
        mergeFrom.value = null
        status.value = 'Merge cancelled.'
        return
      }
      const wasResize = resizeDrag !== null
      const wasPort = portDrag !== null
      const wasLabel = labelDrag !== null
      const wasDisplayText = displayTextDrag !== null
      const wasName = nameDrag !== null
      cancelActiveDocumentGesture(
        wasName
          ? 'Instance name move cancelled.'
          : wasDisplayText
            ? 'Display text move cancelled.'
            : wasLabel
            ? 'Label move cancelled.'
            : wasPort
              ? 'Port move cancelled.'
              : wasResize
                ? 'Resize cancelled.'
                : 'Cancelled.',
      )
      return
    }
    if (escape === 'tool-select') {
      // Keep selection; only leave the sticky tool (Cancel → Select → Deselect).
      chooseEditorTool('select')
      return
    }
    if (escape === 'clear-selection') {
      clearMixedKindClickPending()
      selected.value = new Set()
      selectedPort.value = null
      selectedSegment.value = null
      clearStrokeSelection()
      clearGraphicPathSelection(true)
      clearIncidentalNativeTextSelection()
      return
    }
    return
  }
  if (event.key === 'Enter' && graphicPathDraft.value) {
    event.preventDefault()
    commitGraphicPathFromDraft(graphicPathMode.value === 'polygon')
    return
  }
  if (event.key === 'Enter' && symbolEditor.value?.finishPolygon()) {
    event.preventDefault()
    return
  }
  if (event.key === 'Enter' && wireDraft.value) {
    event.preventDefault()
    wireFreePress = null
    // wireHover is already free-snapped / target-exact via wireHoverFromWorld (P4a).
    acceptWire(finishFree(wireDraft.value, wireHover.value))
    return
  }
  if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey && !typingTarget(event.target)) {
    if (selectedGraphicPathIds.value.size === 1 && tool.value === 'select') {
      event.preventDefault()
      toggleGraphicPathEditMode()
      return
    }
  }
  if (typingTarget(event.target)) return
  const step = NUDGE_STEP_WORLD
  if (mixedKindSelectionActive.value) {
    const mixedRefs = normalizeRefs(canonicalSelection.value)
    if (selectionSupportsOperation(mixedRefs, 'nudge')) {
      let mdx = 0
      let mdy = 0
      if (event.key === 'ArrowRight') mdx = step
      else if (event.key === 'ArrowLeft') mdx = -step
      else if (event.key === 'ArrowDown') mdy = step
      else if (event.key === 'ArrowUp') mdy = -step
      if (mdx !== 0 || mdy !== 0) {
        event.preventDefault()
        nudgeMixedSelection(mdx, mdy)
        return
      }
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault()
      return
    }
  }
  if (selectedStrokeIds.value.size > 0 && selected.value.size === 0 && !hasGraphicPathSelection.value) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      nudgeStrokes(step, 0)
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      nudgeStrokes(-step, 0)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      nudgeStrokes(0, step)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      nudgeStrokes(0, -step)
      return
    }
  }
  if (selectedGraphicPathIds.value.size > 0 && selected.value.size === 0) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      nudgeGraphicPaths(step, 0)
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      nudgeGraphicPaths(-step, 0)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      nudgeGraphicPaths(0, step)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      nudgeGraphicPaths(0, -step)
      return
    }
  }
  if (
    tool.value === 'select' &&
    selected.value.size > 0 &&
    selectedStrokeIds.value.size === 0 &&
    selectedGraphicPathIds.value.size === 0
  ) {
    let dx = 0
    let dy = 0
    if (event.key === 'ArrowRight') dx = step
    else if (event.key === 'ArrowLeft') dx = -step
    else if (event.key === 'ArrowDown') dy = step
    else if (event.key === 'ArrowUp') dy = -step
    if (dx !== 0 || dy !== 0) {
      event.preventDefault()
      const anchor = [...selected.value][0]
      if (anchor) onNudge(anchor, dx, dy)
      return
    }
  }
  if (event.key === ' ') {
    // Arm Space-pan; elbow toggles on keyup only if no pan occurred (D5b.5b).
    event.preventDefault()
    if (!event.repeat) {
      spaceHeld.value = true
      spacePanMoved = false
      marquee.value = null
    }
    return
  }
  const command = event.ctrlKey || event.metaKey
  const key = event.key.toLowerCase()
  if (command && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) {
      redo()
      return
    }
    if (wireDrawingShortcut('z', Boolean(wireDraft.value), { ctrlOrMeta: true }) === 'undo-step') {
      applyWireStepUndo()
      return
    }
    undo()
    return
  }
  if (command && key === 'y') {
    event.preventDefault()
    redo()
    return
  }
  if (command && key === 's') {
    event.preventDefault()
    void save()
    return
  }
  if (command && key === 'c') {
    if (activeSymbol.value || isNativeClipboardTarget(event.target)) return
    if (
      selected.value.size === 0 &&
      selectedGraphicPathIds.value.size === 0 &&
      selectedStrokeIds.value.size === 0
    ) {
      status.value = 'Select a block, graphic path, or freehand stroke to copy.'
      return
    }
    event.preventDefault()
    copySelection()
    stageCopyPublish = true
    try {
      document.execCommand('copy')
    } catch {
      /* `copy` event handler publishes the fragment when the browser fires it. */
    }
    return
  }
  if (command && key === 'd') {
    event.preventDefault()
    duplicateSelection()
    return
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (symbolEditor.value?.removeSelected()) {
      event.preventDefault()
      return
    }
    if (event.key === 'Backspace' && graphicPathDraft.value) {
      event.preventDefault()
      applyGraphicPathStepUndo()
      return
    }
    if (event.key === 'Backspace' && wireDrawingShortcut('Backspace', Boolean(wireDraft.value)) === 'undo-step') {
      event.preventDefault()
      applyWireStepUndo()
      return
    }
    event.preventDefault()
    removeSelection()
  }
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.key !== ' ') return
  const panOccurred = spacePanMoved || Boolean(viewPan?.moved)
  spaceHeld.value = false
  spacePanMoved = false
  if (spaceReleaseAction(Boolean(wireDraft.value), panOccurred) === 'elbow' && wireDraft.value) {
    wireDraft.value = { ...wireDraft.value, elbow: wireDraft.value.elbow === 'h' ? 'v' : 'h' }
  }
}

function pointsAttr(points: Point[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ')
}

function bends(points: Point[]): Point[] {
  return points.slice(1, -1)
}

/** Convert constant screen pixels to world units under the current viewport scale (P0). */
function chromeWorld(screenPx: number): number {
  const zoom = viewport.value.zoom > 0 ? viewport.value.zoom : 1
  return screenPx / zoom
}

const bendHandleSize = computed(() => chromeWorld(6))
const bendHitR = computed(() => chromeWorld(8))
const freeEndTipR = computed(() => chromeWorld(2.5))
const freeEndHandleR = computed(() => chromeWorld(5))
const freeEndHitR = computed(() => chromeWorld(9))

function wireSelected(wireId: string): boolean {
  return wireId === selectedSegment.value
}

function hasPhysicalDocumentGesture(): boolean {
  return Boolean(
    resizeDrag ||
      portDrag ||
      drag ||
      bendDrag ||
      spanDrag ||
      freeEndDrag ||
      junctionDrag ||
      labelDrag ||
      displayTextDrag ||
      nameDrag ||
      graphicPathBodyDrag ||
      graphicPathVertexDrag ||
      graphicPathResizeDrag ||
      strokeBodyDrag ||
      strokeResizeDrag ||
      mixedBodyDrag ||
      wireDraft.value ||
      graphicPathDraft.value ||
      drawing.value,
  )
}

function onWindowBlur(): void {
  focusLossToken += 1
  spaceHeld.value = false
  spacePanMoved = false
  viewPan = null
  // Appearance-only gestures (inspector sliders / colour pickers) must survive brief blur while the OS colour dialog is open.
  if (hasPhysicalDocumentGesture()) {
    cancelActiveDocumentGesture('Gesture cancelled.')
  }
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') onWindowBlur()
}

function onPageHide(): void {
  onWindowBlur()
}

let benchResizeObserver: ResizeObserver | undefined
onMounted(() => {
  void (async () => {
    try {
      userLibrary.value = await libraryStorage.load('lib_user')
    } catch (error) {
      if (error instanceof Error && error.message !== 'Library not found.') {
        status.value = error.message
      }
    }
  })()
  window.addEventListener('keydown', onKeySelectAllCapture, { capture: true })
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('copy', onWindowCopy)
  window.addEventListener('paste', onWindowPaste)
  window.addEventListener('blur', onWindowBlur)
  window.addEventListener('pagehide', onPageHide)
  document.addEventListener('visibilitychange', onVisibilityChange)
  if (props.benchWorkspace && stageEl.value) {
    let resizeFitTimer: ReturnType<typeof setTimeout> | undefined
    benchResizeObserver = new ResizeObserver(() => {
      if (resizeFitTimer) clearTimeout(resizeFitTimer)
      resizeFitTimer = setTimeout(() => {
        fitToken.value += 1
      }, 120)
    })
    benchResizeObserver.observe(stageEl.value)
  }
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('d5d0c')) {
    attachD5d0cStageHooks({
      getDoc: () => doc.value,
      getViewport: () => viewport.value,
      setViewport: (v) => {
        recordStageViewportSet()
        viewport.value = v
        flowBridge.value?.setViewport(v)
      },
      getCanvasSize: () => ({
        width: stageEl.value?.clientWidth ?? 0,
        height: stageEl.value?.clientHeight ?? 0,
      }),
      getSidePanelsOpen: () => benchPanelsOpen.value,
      setSidePanelsOpen: (open: boolean) => {
        benchPanelsOpen.value = open
      },
      edits,
      openInstalled,
      fitViewport: () => {
        fitToken.value += 1
      },
      getSelectedBlockIds: () => [...selected.value],
      setSelectedBlockIds: (ids: readonly string[]) => {
        selected.value = new Set(ids)
        selectedPort.value = null
        selectedSegment.value = null
        clearGraphicPathSelection()
        clearStrokeSelection()
      },
      setSelectedGraphicPathIds: (ids: readonly string[]) => {
        focusGraphicPathSelection([...ids], true)
      },
      setSelectedStrokeIds: (ids: readonly string[]) => {
        focusStrokeSelection([...ids], true)
      },
      getCanonicalSelectionRefs: () => [...canonicalSelection.value],
      getSelectionInteractionDomain: () => selectionDomain.value,
      getSpecializedSelection: () => benchContext().getSpecializedSelection(),
      getInMemoryClipboardDigest: () => benchContext().getInMemoryClipboardDigest(),
      selectionMutationProbe: () => benchContext().selectionMutationProbe(),
      editorKeyDown: (key: string) => benchContext().editorKeyDown(key),
    })
  }
})
onUnmounted(() => {
  benchResizeObserver?.disconnect()
  cancelActiveDocumentGesture()
  window.removeEventListener('keydown', onKeySelectAllCapture, { capture: true })
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('copy', onWindowCopy)
  window.removeEventListener('paste', onWindowPaste)
  window.removeEventListener('blur', onWindowBlur)
  window.removeEventListener('pagehide', onPageHide)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

function benchContext() {
  return {
    getDoc: () => doc.value,
    getViewport: () => viewport.value,
    setViewport: (v: { x: number; y: number; zoom: number }) => {
      recordStageViewportSet()
      viewport.value = v
      const bounds = contentBounds(doc.value)
      frame.value = {
        mode: 'set',
        x: v.x,
        y: v.y,
        width: bounds.width,
        height: bounds.height,
        zoom: v.zoom,
        token: (frame.value?.token ?? 0) + 1,
      }
      flowBridge.value?.setViewport(v)
    },
    getCanvasSize: () => {
      const el = stageEl.value
      return {
        width: el?.clientWidth ?? 0,
        height: el?.clientHeight ?? 0,
      }
    },
    getSidePanelsOpen: () => benchPanelsOpen.value,
    setSidePanelsOpen: (open: boolean) => {
      benchPanelsOpen.value = open
    },
    edits,
    openInstalled,
    fitViewport: () => {
      fitToken.value += 1
    },
    fitContentViewport: () => {
      fitContentViewport()
    },
    getSelectedBlockIds: () => [...selected.value],
    setSelectedBlockIds: (ids: readonly string[]) => {
      selected.value = new Set(ids)
      selectedPort.value = null
      selectedSegment.value = null
      clearGraphicPathSelection()
      clearStrokeSelection()
    },
    setSelectedGraphicPathIds: (ids: readonly string[]) => {
      focusGraphicPathSelection([...ids], true)
    },
    setSelectedStrokeIds: (ids: readonly string[]) => {
      focusStrokeSelection([...ids], true)
    },
    getCanonicalSelectionRefs: () => [...canonicalSelection.value] as ObjectRef[],
    getSelectionInteractionDomain: () => selectionDomain.value,
    getSpecializedSelection: () => ({
      port: selectedPort.value,
      segment: selectedSegment.value,
    }),
    getInMemoryClipboardDigest: () => {
      if (!clip) return null
      return JSON.stringify({
        blocks: clip.blocks.map((b) => b.id),
        graphicPaths: clip.graphicPaths?.map((p) => p.id) ?? [],
        strokes: clip.strokes?.map((s) => s.id) ?? [],
      })
    },
    getClipPasteCount: () => clipPasteCount,
    benchCopySelection: () => copySelection(),
    benchDuplicateSelection: () => duplicateSelection(),
    benchPasteSelection: () => paste(),
    benchDeleteSelection: () => removeSelection(),
    benchRedo: () => {
      edits().redo()
      refreshHistory()
    },
    benchLockAll: () => runUniversalLockUnlock(true),
    benchUnlockAll: () => runUniversalLockUnlock(false),
    historyPast: () => edits().historyCounts().past,
    structuralConnectivityDigest: () => {
      const sheet = doc.value
      const blockName = (blockId: string) => sheet.blocks.find((b) => b.id === blockId)?.name ?? blockId
      const portKey = (portId: string) => {
        const port = sheet.ports.find((p) => p.id === portId)
        if (!port) return portId
        const sym = port.symbolPortId ?? port.name ?? '?'
        return `${blockName(port.blockId)}:${sym}:${port.side ?? '?'}:${port.t ?? '?'}`
      }
      const netName = (netId: string) => sheet.nets.find((n) => n.id === netId)?.name ?? netId
      const endpointKey = (end: import('../core/document').Endpoint) => {
        if (end.kind === 'port') return `port:${portKey(end.portId)}`
        if (end.kind === 'junction') {
          const junction = sheet.junctions.find((j) => j.id === end.junctionId)
          return `jnc-net:${junction ? netName(junction.netId) : end.junctionId}`
        }
        if (end.kind === 'free') return `free:${end.x.toFixed(2)},${end.y.toFixed(2)}`
        return 'unknown'
      }
      const segments = sheet.segments
        .map((s) => ({
          net: netName(s.netId),
          start: endpointKey(s.start),
          end: endpointKey(s.end),
          points: s.points.length,
        }))
        .sort((a, b) => `${a.net}:${a.start}:${a.end}`.localeCompare(`${b.net}:${b.start}:${b.end}`))
      return JSON.stringify({
        blocks: sheet.blocks
          .map((b) => ({ name: b.name, x: Math.round(b.x), y: Math.round(b.y) }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        segments,
        nets: sheet.nets.map((n) => n.name).sort(),
        junctions: sheet.junctions.length,
        labels: sheet.labels.length,
        groups: sheet.groups
          .map((g) => ({ name: g.name, members: g.blockIds.map((id) => blockName(id)).sort() }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        graphicPaths: sheet.graphicPaths.length,
        strokes: sheet.strokes.length,
      })
    },
    atomicMixedOpRollbackProbe: () => {
      const proj = project.value
      const manager = ensureProjectTransactions()
      const sheetId = activeSheetId()
      if (!proj || !manager || !sheetId) return { ok: false, reason: 'no project' }
      const beforeProject = serializeProject(proj)
      const beforePast = edits().historyCounts().past
      const beforeSel = canonicalSelection.value
        .map((r) => `${r.kind}:${r.id}`)
        .sort()
        .join(',')
      const beforeClip = clip
        ? JSON.stringify({
            blocks: clip.blocks.map((b) => b.id),
            graphicPaths: clip.graphicPaths?.map((p) => p.id) ?? [],
            strokes: clip.strokes?.map((s) => s.id) ?? [],
          })
        : null
      const beforePasteCount = clipPasteCount
      const fragment = captureSelectionForCopy(doc.value, canonicalSelection.value)
      if (!fragment) return { ok: false, reason: 'empty fragment' }
      const result = manager.transact('UA1e.1d rollback probe', (p) => {
        const sheet = documentById(p, sheetId)
        if (!sheet) return { ok: false as const, message: 'missing sheet' }
        pasteFragment(sheet, fragment, DUPLICATE_OFFSET, DUPLICATE_OFFSET)
        return { ok: false as const, message: 'UA1e.1d probe abort' }
      })
      const afterProject = serializeProject(proj)
      const afterPast = edits().historyCounts().past
      const afterSel = canonicalSelection.value
        .map((r) => `${r.kind}:${r.id}`)
        .sort()
        .join(',')
      const afterClip = clip
        ? JSON.stringify({
            blocks: clip.blocks.map((b) => b.id),
            graphicPaths: clip.graphicPaths?.map((p) => p.id) ?? [],
            strokes: clip.strokes?.map((s) => s.id) ?? [],
          })
        : null
      const ok =
        !result.ok &&
        beforeProject === afterProject &&
        beforePast === afterPast &&
        beforeSel === afterSel &&
        beforeClip === afterClip &&
        beforePasteCount === clipPasteCount
      return { ok, aborted: !result.ok, message: result.ok ? 'expected refused commit' : result.message }
    },
    editorKeyDown: (key: string) => {
      onKey(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    },
    applyMarqueeWorldBox: (
      box: { x1: number; y1: number; x2: number; y2: number },
      options?: { shift?: boolean; alt?: boolean },
    ) => {
      commitUniversalMarquee({
        x: box.x1,
        y: box.y1,
        width: box.x2 - box.x1,
        height: box.y2 - box.y1,
        shift: options?.shift ?? false,
        alt: options?.alt ?? false,
      })
    },
    applyUniversalSelectAll: () => {
      if (generalDiagramObjectSelectAllActive()) applyUniversalSelectAll()
    },
    viewMemoryRoundTripProbe: () => {
      const location = navigation.value
      if (!location) return { ok: false, reason: 'no navigation' }
      rememberView()
      const key = viewMemoryKeyForLocation(location)
      const stored = viewMemory.get(key)
      if (!stored || stored.selection.length === 0) return { ok: false, reason: 'memory empty' }
      const before = canonicalSelection.value.map((r) => `${r.kind}:${r.id}`).sort().join(',')
      universalSelection.clearCanonical()
      universalSelection.setCanonical(stored.selection)
      universalSelection.pruneForSheet(doc.value)
      const after = canonicalSelection.value.map((r) => `${r.kind}:${r.id}`).sort().join(',')
      return { ok: before === after, before, after }
    },
    /** UA1e.1c Fix 1 — parent sheet selection survives descend into child document and back. */
    viewMemoryHierarchyRoundTripProbe: (blockId: string) => {
      const current = project.value
      const location = navigation.value
      if (!current || !location) return { ok: false, reason: 'no project' }
      const sig = (refs: readonly ObjectRef[]) => refs.map((r) => `${r.kind}:${r.id}`).sort().join(',')
      const before = sig(canonicalSelection.value)
      if (!before) return { ok: false, reason: 'empty selection' }
      const down = descend(current, location, blockId)
      if (down.kind !== 'ok') return { ok: false, reason: down.message ?? 'descend failed' }
      showLocation(down.location, true)
      goParent()
      const after = sig(canonicalSelection.value)
      return { ok: before === after, before, after }
    },
    navigateOpenInstance: (blockId: string) => {
      openInstance(blockId)
    },
    navigateGoRoot: () => {
      goRoot()
    },
    hierarchySnapshotProbe: () => ({
      hasPending: hierarchyOpenSelectionSnapshot !== null,
      pendingLength: hierarchyOpenSelectionSnapshot?.length ?? 0,
    }),
    selectionMutationProbe: () => {
      const blockId = doc.value.blocks[0]?.id
      const strokeA = doc.value.strokes[0]?.id
      const strokeB = doc.value.strokes[1]?.id
      if (!blockId) {
        return {
          assignmentUpdatesCanonical: false,
          inPlaceBlockSetAddIgnored: false,
          strokeAssignMergeUpdatesCanonical: false,
        }
      }
      selected.value = new Set([blockId])
      const assignmentUpdatesCanonical =
        canonicalSelection.value.length === 1 &&
        canonicalSelection.value[0]!.kind === 'block' &&
        canonicalSelection.value[0]!.id === blockId
      const snap = selected.value
      snap.add('__ua1e1_probe_fake__')
      const inPlaceBlockSetAddIgnored =
        canonicalSelection.value.length === 1 &&
        !canonicalSelection.value.some((r) => r.id === '__ua1e1_probe_fake__') &&
        selected.value.size === 1 &&
        selected.value.has(blockId)
      let strokeAssignMergeUpdatesCanonical = !strokeA || !strokeB
      if (strokeA && strokeB) {
        focusStrokeSelection([strokeA], true)
        const merged = new Set(selectedStrokeIds.value)
        merged.add(strokeB)
        selectedStrokeIds.value = merged
        const strokeIds = canonicalSelection.value.filter((r) => r.kind === 'stroke').map((r) => r.id)
        strokeAssignMergeUpdatesCanonical =
          strokeIds.length === 2 && strokeIds.includes(strokeA) && strokeIds.includes(strokeB)
      }
      selected.value = new Set()
      clearStrokeSelection()
      return { assignmentUpdatesCanonical, inPlaceBlockSetAddIgnored, strokeAssignMergeUpdatesCanonical }
    },
  }
}

function benchCleanup(): void {
  openInstalled(createProject('Benchmark idle', emptyDocument()), 'Benchmark workspace reset.')
}

defineExpose({ roundTrip, doc, benchContext, benchCleanup, canonicalSelection })
</script>

<template>
  <div
    class="lab"
    :class="{
      editing: Boolean(activeSymbol),
      'bench-workspace': props.benchWorkspace,
      'bench-panels-collapsed': props.benchWorkspace && !benchPanelsOpen,
    }"
  >
    <header class="toolbar" data-toolbar="docked" data-toolbar-icons="only" role="banner" tabindex="-1" @pointerdown="onEditorChromePointerDown">
      <div v-if="!props.benchWorkspace" class="toolbar-group" data-group="file" role="group" aria-label="Sheets and fixtures">
        <button type="button" class="tool-btn" title="New" aria-label="New" @click="newDiagram">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h5l3 3v9H4V2zm5 0v3h3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6 9h4M8 7v4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Example" aria-label="Example" @click="loadExample">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2l1.5 3.5L13 6l-2.8 2.4L11 12 8 10.2 5 12l.8-3.6L3 6l3.5-.5z" fill="currentColor"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Net test" aria-label="Net test" @click="loadNetTest">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="3" cy="8" r="1.5" fill="currentColor"/><circle cx="13" cy="4" r="1.5" fill="currentColor"/><circle cx="13" cy="12" r="1.5" fill="currentColor"/><path d="M4.5 8H11M11.5 5v6" stroke="currentColor" stroke-width="1.3"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Symbols" aria-label="Symbols" @click="loadSymbols">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 6h10M6 3v10" stroke="currentColor" stroke-width="1.2"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Acceptance" aria-label="Acceptance" @click="loadAcceptance">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Bench" aria-label="Bench" @click="loadBench">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 11h12M4 11V7l4-3 4 3v4M6 11v2m4-2v2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="tool-btn" data-benchgen="open" title="Synthetic bench (D5d.0-A)" aria-label="Synthetic bench" @click="openSyntheticBenchDialog">
          <span class="tool-glyph">Σ</span>
        </button>
        <button type="button" class="tool-btn" title="H1a sample" aria-label="H1a sample" data-load-h1a @click="loadH1aAcceptance">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h6l2 2v10H4V2z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M7 9h5M7 12h4M7 6h3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="G1/G2 sample" aria-label="G1/G2 sample" data-load-g1g2 @click="loadG1g2Acceptance">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="9" y="9" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M7 4.5h2V9" stroke="currentColor" stroke-width="1.2"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Project" aria-label="Project" @click="loadProject">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h5l1 1.5H14v8H2V4z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
        </button>
        <button type="button" class="tool-btn" title="New project" aria-label="New project" @click="newDesign">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h5l1 1.5H14v8H2V4z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 7v5M5.5 9.5h5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
        </button>
        <button type="button" class="tool-btn" data-reference="digital" title="Digital" aria-label="Digital" @click="loadDigital">
          <span class="tool-glyph">D</span>
        </button>
        <button type="button" class="tool-btn" data-reference="signal" title="Signal" aria-label="Signal" @click="loadSignal">
          <span class="tool-glyph">S</span>
        </button>
        <button type="button" class="tool-btn" data-reference="general" title="General" aria-label="General" @click="loadGeneral">
          <span class="tool-glyph">G</span>
        </button>
        <button type="button" class="tool-btn" title="New symbol" aria-label="New symbol" @click="createSymbol">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 5.5v5M5.5 8h5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Shift pin" aria-label="Shift pin" @click="shiftSymbolPin">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="5" cy="8" r="1.5" fill="currentColor"/><path d="M7 8h5M10 5.5 12.5 8 10 10.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Drop pin" aria-label="Drop pin" @click="dropSymbolPin">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5" r="1.5" fill="currentColor"/><path d="M8 7v5M5.5 10 8 12.5 10.5 10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <span class="toolbar-sep" aria-hidden="true" />
      <div class="toolbar-group" data-group="navigate" role="toolbar" aria-label="Select and navigate">
        <button
          type="button"
          class="tool-btn"
          data-tool-id="select"
          :class="{ on: tool === 'select' }"
          title="Select — Esc returns here"
          aria-label="Select"
          :aria-pressed="tool === 'select'"
          @click="chooseEditorTool('select')"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2v12l3.5-3.2L9.8 14l1.4-1.4-3.2-3.2L14 6.2z" fill="currentColor"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-tool-id="pan"
          :class="{ on: tool === 'pan' }"
          title="Pan — MMB drag · Space+LMB · or this tool"
          aria-label="Pan"
          :aria-pressed="tool === 'pan'"
          @click="chooseEditorTool('pan')"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 10 4H9v3h3V6l2.5 2L12 10.5V9H9v3h1l-2 2.5L6 12h1V9H4v1.5L1.5 8 4 6v1h3V4H6z" fill="currentColor"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-fit-content-view
          title="Fit view — show all diagram content"
          aria-label="Fit view"
          @click="fitContentViewport"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 5.5V3.5h2M11.5 3.5h2v2M13.5 11.5v2h-2M4.5 13.5h-2v-2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            <path d="M5.5 5.5h5v5h-5z" fill="none" stroke="currentColor" stroke-width="1.2" />
          </svg>
        </button>
      </div>
      <span class="toolbar-sep" aria-hidden="true" />
      <div class="toolbar-group" data-group="draw" role="toolbar" aria-label="Draw">
        <button
          type="button"
          class="tool-btn"
          data-tool-id="wire"
          :class="{ on: tool === 'wire' }"
          title="Wire — sticky; click again for Select · Enter finishes stub · Esc cancels"
          aria-label="Wire"
          :aria-pressed="tool === 'wire'"
          @click="chooseEditorTool('wire')"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 11h3v3H2zm9-9h3v3h-3zM5.2 11.5 10.5 4.8l1.1 1.1-5.3 6.7z" fill="currentColor"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-tool-id="freehand"
          :class="{ on: tool === 'freehand' }"
          title="Freehand — sticky; click again for Select"
          aria-label="Freehand"
          :aria-pressed="tool === 'freehand'"
          @click="chooseEditorTool('freehand')"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 12c2-3 3-5 5-5s2 3 4 3 3-2 3-2l1 1s-1 3-4 3-3-3-5-3-2 2-3 3z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-tool-id="graphic"
          :class="{ on: tool === 'graphic' }"
          title="Graphic path — line / polyline / polygon"
          aria-label="Graphic path"
          :aria-pressed="tool === 'graphic'"
          @click="chooseEditorTool('graphic')"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 12 6 4l3 3 5-7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div v-if="tool === 'graphic'" class="tool-mode-row" role="group" aria-label="Graphic path mode">
          <button type="button" class="tool-btn" :class="{ on: graphicPathMode === 'line' }" @click="setGraphicPathMode('line')">Line</button>
          <button type="button" class="tool-btn" :class="{ on: graphicPathMode === 'polyline' }" @click="setGraphicPathMode('polyline')">Poly</button>
          <button type="button" class="tool-btn" :class="{ on: graphicPathMode === 'polygon' }" @click="setGraphicPathMode('polygon')">Polyg</button>
        </div>
        <button
          type="button"
          class="tool-btn"
          data-tool-id="port"
          :class="{ on: tool === 'port' }"
          title="Add port — sticky; click again for Select"
          aria-label="Add port"
          :aria-pressed="tool === 'port'"
          @click="beginAddPort"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="13" cy="8" r="1.6" fill="currentColor"/></svg>
        </button>
      </div>
      <span class="toolbar-sep" aria-hidden="true" />
      <div class="toolbar-group" data-group="edit" role="group" aria-label="Edit">
        <button
          type="button"
          class="tool-btn"
          data-group-action="group"
          :disabled="selected.size < 2"
          title="Group selected blocks"
          aria-label="Group"
          @click="groupSelection"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="9" y="9" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M7 4.5h2.5V9" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-group-action="ungroup"
          :disabled="!canUngroupSelection"
          title="Ungroup — select a group or all its members"
          aria-label="Ungroup"
          @click="ungroupSelection"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="9" y="9" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 3.5h2.5M11.5 6V8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-duplicate-selection
          :disabled="!canDuplicateSelection"
          title="Duplicate — Ctrl/Cmd+D · or Shift+drag"
          aria-label="Duplicate"
          @click="duplicateSelection"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 10V3.5A1.5 1.5 0 0 1 4.5 2H11" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
        </button>
        <button type="button" class="tool-btn" :disabled="selected.size === 0 && !selectedPort && !hasStrokeSelection && !selectedSegment && !hasGraphicPathSelection" title="Delete — Del" aria-label="Delete" @click="removeSelection">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h10M6 5V3.5h4V5m-.5 0v8h-5V5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>
        </button>
        <template v-if="hasStrokeSelection && tool === 'select' && !hasGraphicPathSelection && !mixedSelectionInspector">
          <label class="tool-check" data-stroke-locked title="Lock freehand strokes — Alt+click to select when locked">
            <input
              type="checkbox"
              :checked="strokeLockMixed.checked"
              :disabled="strokeLockMixed.disabled"
              @change="commitStrokesLocked($event)"
            />
            Lock
          </label>
        </template>
        <template v-if="hasGraphicPathSelection && tool === 'select' && !mixedSelectionInspector">
          <button
            v-if="selectedGraphicPathIds.size === 1"
            type="button"
            class="tool-btn tool-btn-segment"
            data-graphic-path-edit-mode="object"
            :class="{ on: graphicPathEditMode === 'object' }"
            title="Object editing — move and resize path (Tab)"
            aria-label="Object editing"
            :aria-pressed="graphicPathEditMode === 'object'"
            @click="uiGraphicPathObjectMode()"
          >
            Obj
          </button>
          <button
            v-if="selectedGraphicPathIds.size === 1"
            type="button"
            class="tool-btn tool-btn-segment"
            data-graphic-path-edit-mode="vertex"
            :class="{ on: graphicPathEditMode === 'vertex' }"
            title="Vertex editing — move, insert, delete vertices (Tab)"
            aria-label="Vertex editing"
            :aria-pressed="graphicPathEditMode === 'vertex'"
            @click="uiGraphicPathVertexMode()"
          >
            Vtx
          </button>
          <label class="tool-check" data-graphic-path-locked title="Lock graphic paths — Alt+click to select when locked">
            <input
              type="checkbox"
              :checked="graphicPathLockMixed.checked"
              :disabled="graphicPathLockMixed.disabled"
              @change="commitGraphicPathsLocked($event)"
            />
            Lock
          </label>
        </template>
        <button
          type="button"
          class="tool-btn"
          data-show-grid
          :class="{ on: showGrid }"
          :title="showGrid ? 'Hide grid' : 'Show grid'"
          :aria-label="showGrid ? 'Hide grid' : 'Show grid'"
          :aria-pressed="showGrid"
          @click="showGrid = !showGrid"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.2" />
            <path d="M2.5 6.5h11M2.5 9.5h11M6.5 2.5v11M9.5 2.5v11" fill="none" stroke="currentColor" stroke-width="1.1" />
          </svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-snap
          :class="{ on: snapOn }"
          :title="snapOn ? 'Disable snapping' : 'Enable snapping'"
          :aria-label="snapOn ? 'Disable snapping' : 'Enable snapping'"
          :aria-pressed="snapOn"
          @click="snapOn = !snapOn"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h3v3H2zm9 0h3v3h-3zM2 11h3v3H2zm9 0h3v3h-3zM5 3.5h6M3.5 5v6M12.5 5v6M5 12.5h6" stroke="currentColor" stroke-width="1.2"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-preferences
          :class="{ on: preferencesOpen }"
          title="Editor preferences"
          aria-label="Editor preferences"
          :aria-pressed="preferencesOpen"
          @click="preferencesOpen = !preferencesOpen"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.3" />
            <path
              d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.1 3.1l1.1 1.1M11.8 11.8l1.1 1.1M12.9 3.1l-1.1 1.1M4.2 11.8l-1.1 1.1"
              fill="none"
              stroke="currentColor"
              stroke-width="1.2"
              stroke-linecap="round"
            />
          </svg>
        </button>
        <button type="button" class="tool-btn" title="Convert" aria-label="Convert" @click="convertSelected">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5c2-3 8-3 10 0M13 3v3h-3M13 11c-2 3-8 3-10 0M3 13v-3h3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="tool-btn" :disabled="!preview" title="Confirm wire" aria-label="Confirm wire" @click="confirmPreview">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 9c2 0 3-3 5-3s2 4 4 4 3-2 3-2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M10 3.5 12.5 6 10 8.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="tool-btn" data-action="undo" :disabled="!canUndo" :title="project ? 'Undo — Ctrl/Cmd+Z' : 'Undo — Ctrl/Cmd+Z'" aria-label="Undo" @click="undo">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3 3 7l4 4V8.5c3 0 5 1 6 3-.5-3.5-2.5-5-6-5V3z" fill="currentColor"/></svg>
        </button>
        <button type="button" class="tool-btn" data-action="redo" :disabled="!canRedo" :title="project ? 'Redo — Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y' : 'Redo — Ctrl/Cmd+Shift+Z or Y'" aria-label="Redo" @click="redo">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3l4 4-4 4V8.5c-3 0-5 1-6 3-.5-3.5 2.5-5 6-5V3z" fill="currentColor"/></svg>
        </button>
      </div>
      <span class="toolbar-sep" aria-hidden="true" />
      <div class="toolbar-group" data-group="io" role="group" aria-label="Save and load">
        <button type="button" class="tool-btn" title="Save — Ctrl/Cmd+S" aria-label="Save" @click="save">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h8l2 2v10H3V2zm2 0v4h5V2m-6 8h8v4H4v-4z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Reload" aria-label="Reload" @click="reloadSaved">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.2-3.3M13 3v3h-3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Load file" aria-label="Load file" @click="fileEl?.click()">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7.5 8 12l5-4.5M8 2v10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 14h12" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Check round-trip" aria-label="Check round-trip" @click="checkRoundTrip">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h7l2 2v6H3V5zm7 0v2h2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 9.5 7 11l3-3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-action="export-svg"
          :disabled="exportSvgBusy"
          title="Export sheet as SVG (white). Shift+click: transparent background."
          aria-label="Export sheet as SVG"
          @click="exportActiveSheetSvgWhite"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h10v12H3V2zm1 1v8h8V3H4zm1.5 9h5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M6 6.5h4M6 8.5h3" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>
        </button>
        <button
          type="button"
          class="tool-btn"
          data-action="import-artwork"
          title="Import image (PNG, JPEG, SVG)"
          aria-label="Import image"
          @click="requestArtworkImport"
        >
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3" width="11" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="6" cy="7" r="1.4" fill="currentColor"/><path d="M3.5 11.5 7 8l2 2 3-3.5 2.5 5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <span class="toolbar-sep" aria-hidden="true" />
      <div class="toolbar-group" data-group="view" role="group" aria-label="View">
        <button
          v-if="props.benchWorkspace"
          type="button"
          class="tool-btn"
          :disabled="props.benchPanelsLocked"
          :title="
            props.benchPanelsLocked
              ? 'Side panels locked during benchmark run'
              : benchPanelsOpen
                ? 'Hide library and properties panels'
                : 'Show library and properties panels'
          "
          @click="benchPanelsOpen = !benchPanelsOpen"
        >
          {{ benchPanelsOpen ? '◧' : '◨' }}
        </button>
        <button type="button" class="tool-btn" data-action="zoom-in" title="Zoom in" aria-label="Zoom in" @click="zoomToken += 1">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5 14 14M5 7h4M7 5v4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
        </button>
        <button type="button" class="tool-btn" data-action="zoom-out" title="Zoom out" aria-label="Zoom out" @click="zoomToken -= 1">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5 14 14M5 7h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
        </button>
        <span
          v-if="canonicalSelectionToolbarStatus"
          class="zoom selection-status"
          data-universal-selection-toolbar-count
          :title="canonicalSelectionToolbarStatus.title"
        >{{ canonicalSelectionToolbarStatus.count }} selected</span>
        <span class="zoom" title="Sheet status">{{ doc.blocks.length }} · {{ viewport.zoom.toFixed(2) }}×</span>
      </div>
      <input ref="fileEl" class="file" type="file" accept="application/json,.json" @change="onFile" />
      <input
        ref="artworkFileEl"
        class="file"
        type="file"
        accept="image/png,image/jpeg,image/svg+xml,image/webp,.png,.jpg,.jpeg,.svg,.webp"
        @change="onArtworkFile"
      />
      <input ref="libraryFile" class="file" data-library-import type="file" accept="application/json,.json" @change="onLibraryFile" />
    </header>
    <aside v-show="!props.benchWorkspace || benchPanelsOpen" class="palette" tabindex="-1" @pointerdown="onEditorChromePointerDown">
      <div v-if="project" class="tree" :data-tree-open="treeOpen">
        <button type="button" @click="treeOpen = !treeOpen">{{ treeOpen ? 'Hide tree' : 'Show tree' }}</button>
        <template v-if="treeOpen">
          <button type="button" class="tree-item" :class="{ on: pathKey === '' }" data-tree-key="" @click="goRoot">{{ project.name }}</button>
          <HierarchyTree :project="project" :steps="[]" :expanded="expanded" :current-key="pathKey" @toggle="toggleBranch" @open="goToSteps($event, true)" />
        </template>
      </div>
      <SymbolEditor
        v-if="activeSymbol"
        ref="symbolEditor"
        :symbol="activeSymbol"
        :instances="symbolInstances"
        :categories="symbolCategories"
        :assets="symbolEditorAssets"
        @execute="runSymbol"
        @begin="symbolEditBegin"
        @preview="previewSymbol"
        @commit="commitSymbol"
        @cancel="cancelSymbol"
        @place="placeSymbolInstance"
        @save-library="saveOpenSymbol"
        @publish="publishOpenSymbol"
        @duplicate="duplicateOpenSymbol"
        @export-library="exportUserLibrary"
        @import-library="requestLibraryImport"
        @close="closeSymbolEditor"
      />
      <template v-else>
        <SymbolPalette
          :libraries="paletteLibraries"
          :diagnostics="libraryDiagnostics"
          @place="placeFromPalette"
          @edit="editFromPalette"
          @copy="copyToUserLibrary"
          @remove="removeFromUserLibrary"
          @export="exportUserLibrary"
          @import="requestLibraryImport"
        />
        <p>Plain blocks</p>
        <button v-for="template in BLOCK_TEMPLATES" :key="template.name" @click="addFrom(template)">{{ template.name }}</button>
      </template>
    </aside>
    <div class="sheet-column">
      <div
        v-if="project && navigation"
        class="crumbs hierarchy-chrome"
        data-chrome="hierarchy"
        role="navigation"
        aria-label="Hierarchy"
        :data-path-ids="pathKey"
        :data-shared="sharedLabel ?? ''"
      >
        <button v-for="(crumb, index) in crumbs" :key="`${crumb.blockId ?? 'root'}-${index}`" type="button" class="crumb-label" :title="crumb.label" @click="goToSteps(crumb.steps, true)">{{ crumb.label }}</button>
        <span class="toolbar-sep crumbs-sep" aria-hidden="true" />
        <button type="button" class="tool-btn" title="Root" aria-label="Root" @click="goRoot">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 2 7h2v6h3V9h2v4h3V7h2z" fill="currentColor"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Up" aria-label="Up" :disabled="pathKey === ''" @click="goParent">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3 3 8h3v5h4V8h3z" fill="currentColor"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Back" aria-label="Back" :disabled="!canNavBack" @click="goBack">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3 4 8l5 5V9.5h4v-3H9V3z" fill="currentColor"/></svg>
        </button>
        <button type="button" class="tool-btn" title="Forward" aria-label="Forward" :disabled="!canNavForward" @click="goForward">
          <svg class="tool-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3l5 5-5 5V9.5H3v-3h4V3z" fill="currentColor"/></svg>
        </button>
        <span v-if="sharedLabel" class="hint">{{ sharedLabel }}</span>
      </div>
      <div
        v-if="project && sheetTabs.length > 0"
        class="sheet-tabs"
        data-chrome="sheet-tabs"
        role="tablist"
        aria-label="Open sheets"
      >
        <div
          v-for="tab in sheetTabs"
          :key="tab.key"
          class="sheet-tab"
          :class="{ active: tab.key === activeSheetTabKey }"
          :data-sheet-tab-key="tab.key"
          :data-sheet-tab-doc="tab.documentId"
          role="presentation"
        >
          <button
            type="button"
            class="sheet-tab-main"
            role="tab"
            :aria-selected="tab.key === activeSheetTabKey"
            :title="tab.label"
            @click="activateSheetTab(tab.key)"
          >
            {{ tab.label }}
          </button>
          <button
            type="button"
            class="sheet-tab-close"
            :aria-label="`Close ${tab.label} tab`"
            :disabled="sheetTabs.length <= 1"
            @click="closeSheetTab(tab.key, $event)"
          >
            ×
          </button>
        </div>
      </div>
    <div
      ref="stageEl"
      class="stage"
      tabindex="-1"
      :class="[stageCursorClass, { 'wire-tool-active': tool === 'wire' }]"
      :data-tool="tool"
      :data-space-pan="spaceHeld"
      :data-doc-id="doc.id"
      :data-blocks="doc.blocks.length"
      :data-nets="doc.nets.length"
      :data-junctions="doc.junctions.length"
      :data-segments="doc.segments.length"
      :data-symbols="doc.symbols.length"
      :data-assets="doc.assets.length"
      :data-asset-sums="doc.assets.map((asset) => asset.checksum).join('|')"
      :data-diagnostics="diagnostics.length"
      :data-labels="doc.labels.length"
      :data-revisions="doc.symbols.map((symbol) => `${symbol.id}:${symbol.revision ?? ''}`).join('|')"
      :data-project="project?.id ?? ''"
      :data-path-ids="pathKey"
      :data-interface-ports="interfacePortIds"
      :data-component-refs="doc.blocks.filter((block) => block.componentId).map((block) => `${block.name}:${block.componentId}`).join('|')"
      :data-bindings="bindings"
      :data-anchors="anchors"
      :data-block-pos="blockPositions"
      @pointerdown.capture="onStageCanvasPointerDownCapture"
      @pointerdown="onStagePointerDown"
      @pointermove="onStagePointerMove"
      @pointerup="onStagePointerUp"
      @mousedown="onStageAuxMouseDown"
      @contextmenu="onStageContextMenu"
      @wheel.capture="onStageWheel"
      @dragover="onStageDragOver"
      @drop="onStageDrop"
    >
      <!-- P0b/P4: grid under Vue Flow; visibility independent of snapOn -->
      <svg class="world-grid" aria-hidden="true" :style="worldStyle">
        <g v-if="showGrid" class="grid">
          <line v-for="value in gridLines" :key="`x-${value}`" :x1="value" y1="0" :x2="value" y2="1600" />
          <line v-for="value in gridLines" :key="`y-${value}`" x1="0" :y1="value" x2="1600" :y2="value" />
        </g>
      </svg>
      <VueFlow
        :nodes="flowNodesForStage"
        :edges="[]"
        :nodes-draggable="tool === 'select' && !spaceHeld && !mixedKindSelectionActive"
        :pan-on-drag="panDragButtons"
        :nodes-connectable="false"
        :elements-selectable="false"
        :selection-key-code="null"
        :multi-selection-key-code="null"
        :select-nodes-on-drag="false"
        :zoom-on-scroll="false"
        :zoom-on-pinch="false"
        :zoom-on-double-click="false"
        :min-zoom="0.25"
        :max-zoom="2.5"
        fit-view-on-init
        @viewport-change="onViewport"
        @node-click="onNodeClick"
        @node-double-click="onNodeDoubleClick"
        @node-drag-start="onDragStart"
        @node-drag="onDrag"
        @node-drag-stop="onDragStop"
      >
        <template #node-block="nodeProps">
          <BlockNode
            :block-id="nodeProps.id"
            :name="nodeProps.data.name"
            :width="nodeProps.data.width"
            :height="nodeProps.data.height"
            :ports="nodeProps.data.ports"
            :leads="nodeProps.data.leads"
            :shapes="nodeProps.data.shapes"
            :labels="nodeProps.data.labels"
            :assets="nodeProps.data.assets"
            :selected="nodeProps.data.selected"
            :handles="nodeProps.data.handles"
            :zoom="viewport.zoom"
            :symbol-width="nodeProps.data.symbolWidth"
            :symbol-height="nodeProps.data.symbolHeight"
            :ports-live="nodeProps.data.portsLive"
            :selected-port="nodeProps.data.selectedPort"
            :show-name="nodeProps.data.showName"
            :show-port-names="nodeProps.data.showPortNames"
            :display-text="nodeProps.data.displayText"
            :display-text-format="nodeProps.data.displayTextFormat"
            :display-math="nodeProps.data.displayMath"
            :display-formatted="nodeProps.data.displayFormatted"
            :display-plain="nodeProps.data.displayPlain"
            :show-display-text="nodeProps.data.showDisplayText"
            :display-text-offset-x="nodeProps.data.displayTextOffsetX"
            :display-text-offset-y="nodeProps.data.displayTextOffsetY"
            :name-offset-x="nodeProps.data.nameOffsetX"
            :name-offset-y="nodeProps.data.nameOffsetY"
            :appearance="nodeProps.data.appearance"
            :locked="nodeProps.data.locked"
            :visible-port-marks="nodeProps.data.visiblePortMarks"
            :mixed-kind-selection-active="nodeProps.data.mixedKindSelectionActive"
            @nudge="onNudge"
            @port-hover="hoveredPortId = $event"
            @port-hover-end="(id) => { if (hoveredPortId === id) hoveredPortId = null }"
            @context="onBlockContext"
            @resize-start="onResizeStart"
            @resize-end="onResizeEnd"
            @resize-cancel="onResizeCancel"
            @port-down="onPortDown"
            @display-text-down="onDisplayTextDown"
            @name-down="onNameDown"
            @body-down="onBlockBodyPointerDown"
          />
        </template>
        <FlowBridge ref="flowBridge" :port-count="doc.ports.length" :ids="doc.blocks.map((block) => block.id)" :fit-token="fitToken" :pin-key="pinKey" :zoom-token="zoomToken" :frame="frame" @viewport="onViewport" />
      </VueFlow>
      <svg
        class="world"
        :class="{ drawing: tool === 'freehand' || tool === 'wire' || tool === 'port' || tool === 'graphic' }"
        :style="worldStyle"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
        @lostpointercapture="onLostPointerCapture"
        @dblclick="onWorldDblClick"
      >
        <defs>
          <marker
            id="dl-arrow-end"
            markerUnits="strokeWidth"
            orient="auto"
            overflow="visible"
            refX="4"
            refY="2.5"
            markerWidth="5"
            markerHeight="5"
            viewBox="0 0 6 6"
          >
            <path d="M0,0 L6,3 L0,6 Z" class="wire-arrow-fill" />
          </marker>
          <marker
            id="dl-arrow-start"
            markerUnits="strokeWidth"
            orient="auto-start-reverse"
            overflow="visible"
            refX="4"
            refY="2.5"
            markerWidth="5"
            markerHeight="5"
            viewBox="0 0 6 6"
          >
            <path d="M0,0 L6,3 L0,6 Z" class="wire-arrow-fill" />
          </marker>
          <marker
            v-for="def in graphicPathMarkerPresentation.defs"
            :key="def.id"
            :id="def.id"
            :markerUnits="def.markerUnits"
            :orient="def.orient"
            overflow="visible"
            :refX="def.refX"
            :refY="def.refY"
            :markerWidth="def.markerWidth"
            :markerHeight="def.markerHeight"
            :viewBox="def.viewBox"
          >
            <g v-html="def.content" />
          </marker>
        </defs>
        <polyline
          v-for="wire in wires"
          :key="`${wire.id}-hit`"
          :points="pointsAttr(wire.points)"
          class="hit"
          @pointerdown="onSpanDown(wire.id, $event)"
        />
        <polyline
          v-for="wire in wires"
          :key="`${wire.id}:${wire.markerStart ? 1 : 0}:${wire.markerEnd ? 1 : 0}`"
          :points="pointsAttr(wire.points)"
          class="wire"
          :class="{ selected: wire.id === selectedSegment }"
          :marker-start="wire.markerStart ? 'url(#dl-arrow-start)' : undefined"
          :marker-end="wire.markerEnd ? 'url(#dl-arrow-end)' : undefined"
        />
        <circle v-if="portPreview" class="port-preview" :cx="portPreview.x" :cy="portPreview.y" r="5" />
        <circle
          v-if="freeEndSnapPort"
          class="port-preview"
          :class="{ 'port-preview-reject': !freeEndSnapPort.allow }"
          :cx="freeEndSnapPort.x"
          :cy="freeEndSnapPort.y"
          r="6"
        />
        <polyline v-if="wirePreview" :points="pointsAttr(wirePreview)" class="preview" />
        <polyline v-if="preview" :points="pointsAttr(preview)" class="preview" />
        <circle
          v-for="junction in doc.junctions"
          :key="junction.id"
          class="junction"
          :cx="junction.x"
          :cy="junction.y"
          r="5"
          @pointerdown="onJunctionDown(junction.id, $event)"
        />
        <template v-for="wire in wires" :key="`${wire.id}-handles`">
          <template v-if="wireSelected(wire.id)">
            <g v-for="(bend, index) in bends(wire.points)" :key="`${wire.id}-bend-${index}`" class="bend-group">
              <circle
                class="bend-hit"
                :cx="bend.x"
                :cy="bend.y"
                :r="bendHitR"
                @pointerdown="startBend(wire.id, index + 1, $event)"
              />
              <rect
                class="bend"
                :x="bend.x - bendHandleSize / 2"
                :y="bend.y - bendHandleSize / 2"
                :width="bendHandleSize"
                :height="bendHandleSize"
              />
            </g>
          </template>
          <g v-if="wire.start.kind === 'free'" class="free-end-group">
            <circle
              class="free-end-hit"
              :cx="wire.start.x"
              :cy="wire.start.y"
              :r="freeEndHitR"
              @pointerdown="onFreeEndDown(wire.id, 'start', $event)"
            />
            <circle
              class="free-end"
              :class="{
                tip: !wireSelected(wire.id),
                'continue-ready': wireContinuationReady(wire.id, 'start'),
              }"
              :cx="wire.start.x"
              :cy="wire.start.y"
              :r="wireSelected(wire.id) ? freeEndHandleR : freeEndTipR"
            />
          </g>
          <g v-if="wire.end.kind === 'free'" class="free-end-group">
            <circle
              class="free-end-hit"
              :cx="wire.end.x"
              :cy="wire.end.y"
              :r="freeEndHitR"
              @pointerdown="onFreeEndDown(wire.id, 'end', $event)"
            />
            <circle
              class="free-end"
              :class="{
                tip: !wireSelected(wire.id),
                'continue-ready': wireContinuationReady(wire.id, 'end'),
              }"
              :cx="wire.end.x"
              :cy="wire.end.y"
              :r="wireSelected(wire.id) ? freeEndHandleR : freeEndTipR"
            />
          </g>
        </template>
        <template v-for="gpath in doc.graphicPaths" :key="`${gpath.id}-gfx`">
          <polyline
            v-if="!gpath.closed"
            :points="pointsAttr(worldVertices(gpath))"
            class="graphic-path-hit"
            :stroke-width="graphicHitStrokeWorld"
            @pointerdown="onGraphicPathPointerDown(gpath.id, $event)"
            @contextmenu="onGraphicPathContext(gpath.id, $event)"
            @dblclick="onGraphicPathDblClick(gpath.id, $event)"
          />
          <polygon
            v-else
            :points="pointsAttr(worldVertices(gpath))"
            class="graphic-path-hit"
            :stroke-width="graphicHitStrokeWorld"
            @pointerdown="onGraphicPathPointerDown(gpath.id, $event)"
            @contextmenu="onGraphicPathContext(gpath.id, $event)"
            @dblclick="onGraphicPathDblClick(gpath.id, $event)"
          />
          <polyline
            v-if="!gpath.closed"
            :points="pointsAttr(worldVertices(gpath))"
            class="graphic-path"
            :class="{ selected: graphicPathIsSelected(gpath.id) }"
            :data-graphic-path-id="gpath.id"
            :stroke="graphicPathLinePresentation.get(gpath.id)!.stroke"
            :stroke-width="graphicPathLinePresentation.get(gpath.id)!.strokeWidth"
            :stroke-opacity="graphicPathLinePresentation.get(gpath.id)!.strokeOpacity"
            :stroke-dasharray="graphicPathLinePresentation.get(gpath.id)!.strokeDasharray"
            :fill="graphicPathLinePresentation.get(gpath.id)!.fill"
            :fill-opacity="graphicPathLinePresentation.get(gpath.id)!.fillOpacity"
            :marker-start="graphicPathMarkerPresentation.urlsByPathId.get(gpath.id)?.markerStart"
            :marker-end="graphicPathMarkerPresentation.urlsByPathId.get(gpath.id)?.markerEnd"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />
          <polygon
            v-else
            :points="pointsAttr(worldVertices(gpath))"
            class="graphic-path"
            :class="{ selected: graphicPathIsSelected(gpath.id) }"
            :data-graphic-path-id="gpath.id"
            :stroke="graphicPathLinePresentation.get(gpath.id)!.stroke"
            :stroke-width="graphicPathLinePresentation.get(gpath.id)!.strokeWidth"
            :stroke-opacity="graphicPathLinePresentation.get(gpath.id)!.strokeOpacity"
            :stroke-dasharray="graphicPathLinePresentation.get(gpath.id)!.strokeDasharray"
            :fill="graphicPathLinePresentation.get(gpath.id)!.fill"
            :fill-opacity="graphicPathLinePresentation.get(gpath.id)!.fillOpacity"
            vector-effect="non-scaling-stroke"
            pointer-events="none"
          />
        </template>
        <g
          v-for="chrome in graphicPathSelectionChrome"
          :key="`gph-sel-${chrome.id}`"
          class="object-selection-chrome"
          data-graphic-path-selection-chrome
          :data-graphic-path-id="chrome.id"
        >
          <rect
            class="object-selection-frame"
            :class="{ locked: chrome.locked }"
            :x="chrome.bounds.x"
            :y="chrome.bounds.y"
            :width="chrome.bounds.width"
            :height="chrome.bounds.height"
            pointer-events="none"
          />
        </g>
        <g
          v-for="chrome in strokeSelectionChrome"
          :key="`stk-sel-${chrome.id}`"
          class="object-selection-chrome"
          data-stroke-selection-chrome
          :data-stroke-id="chrome.id"
        >
          <rect
            class="object-selection-frame"
            :class="{ locked: chrome.locked }"
            :x="chrome.bounds.x"
            :y="chrome.bounds.y"
            :width="chrome.bounds.width"
            :height="chrome.bounds.height"
            pointer-events="none"
          />
        </g>
        <g
          v-if="graphicPathEditUi"
          class="graphic-path-edit"
          data-graphic-path-edit
          :data-graphic-path-edit-mode="graphicPathEditUi.mode"
        >
          <template v-if="graphicPathEditUi.mode === 'object'">
            <rect
              class="graphic-path-resize-frame"
              :class="{ locked: graphicPathEditUi.locked }"
              :x="graphicPathEditUi.bounds.x"
              :y="graphicPathEditUi.bounds.y"
              :width="graphicPathEditUi.bounds.width"
              :height="graphicPathEditUi.bounds.height"
              pointer-events="none"
            />
            <g v-for="item in graphicPathEditUi.handles" :key="`gr-${item.handle}`">
              <circle
                class="graphic-path-resize-hit"
                data-graphic-path-resize-hit
                :data-resize="item.handle"
                :cx="item.x"
                :cy="item.y"
                :r="graphicPathEditUi.hitR"
                @pointerdown="onGraphicPathResizeStart(item.handle, $event)"
              />
              <rect
                class="graphic-path-resize-handle"
                :x="item.x - graphicPathEditUi.handleSize / 2"
                :y="item.y - graphicPathEditUi.handleSize / 2"
                :width="graphicPathEditUi.handleSize"
                :height="graphicPathEditUi.handleSize"
                pointer-events="none"
              />
            </g>
          </template>
          <template v-else>
            <circle
              v-for="(pt, idx) in graphicPathEditUi.verts"
              :key="`gv-${idx}`"
              class="graphic-vertex-handle"
              :class="{ on: graphicPathEditUi.selectedVertex === idx }"
              :cx="pt.x"
              :cy="pt.y"
              :r="graphicPathEditUi.vertexR"
              pointer-events="none"
            />
            <circle
              v-for="(pt, idx) in graphicPathEditUi.verts"
              :key="`gv-hit-${idx}`"
              class="graphic-vertex-hit"
              :cx="pt.x"
              :cy="pt.y"
              :r="graphicPathEditUi.hitR"
              @pointerdown="onGraphicPathVertexHandleDown(graphicPathEditUi.pathId, idx, $event)"
            />
          </template>
        </g>
        <polyline
          v-if="graphicPathPreviewPoints && graphicPathPreviewPoints.length >= 1"
          :points="pointsAttr(graphicPathPreviewPoints)"
          class="preview graphic-path-live"
          :stroke="DEFAULT_GRAPHIC_PATH_STYLE.stroke"
          :stroke-width="DEFAULT_GRAPHIC_PATH_STYLE.strokeWidth"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
        <path
          v-for="stroke in doc.strokes"
          v-show="strokeInkPresentationById.has(stroke.id)"
          :key="stroke.id"
          :data-stroke-id="stroke.id"
          :d="strokeInkPresentationById.get(stroke.id)!.d"
          :fill="strokeInkPresentationById.get(stroke.id)!.fill"
          :fill-opacity="strokeInkPresentationById.get(stroke.id)!.fillOpacity"
          class="ink"
          :class="{ selected: strokeIsSelected(stroke.id) }"
          @pointerdown="onStrokePointerDown(stroke.id, $event)"
        />
        <g v-if="strokeEditUi" class="stroke-resize" data-stroke-edit>
          <rect
            class="stroke-resize-frame"
            :class="{ locked: strokeEditUi.locked }"
            :x="strokeEditUi.bounds.x"
            :y="strokeEditUi.bounds.y"
            :width="strokeEditUi.bounds.width"
            :height="strokeEditUi.bounds.height"
            pointer-events="none"
          />
          <g v-for="item in strokeEditUi.handles" :key="`stk-${item.handle}`">
            <circle
              class="stroke-resize-hit"
              :cx="item.x"
              :cy="item.y"
              :r="strokeEditUi.hitR"
              @pointerdown="onStrokeResizeStart(item.handle, $event)"
            />
            <rect
              class="stroke-resize-handle"
              :x="item.x - strokeEditUi.handleSize / 2"
              :y="item.y - strokeEditUi.handleSize / 2"
              :width="strokeEditUi.handleSize"
              :height="strokeEditUi.handleSize"
              pointer-events="none"
            />
          </g>
        </g>
        <path v-if="drawing" :d="inkStrokePath(drawing, 8)" class="ink live" fill="#2c3a4a" />
        <rect v-if="marqueeBox" class="marquee" :x="marqueeBox.x" :y="marqueeBox.y" :width="marqueeBox.width" :height="marqueeBox.height" />
        <rect
          v-if="groupSelectionOutline"
          class="group-outline"
          data-group-outline
          :x="groupSelectionOutline.x"
          :y="groupSelectionOutline.y"
          :width="groupSelectionOutline.width"
          :height="groupSelectionOutline.height"
        />
        <g v-if="groupResizeUi" class="group-resize" data-group-resize>
          <rect
            class="group-resize-frame"
            :x="groupResizeUi.bounds.x"
            :y="groupResizeUi.bounds.y"
            :width="groupResizeUi.bounds.width"
            :height="groupResizeUi.bounds.height"
            pointer-events="none"
          />
          <g v-for="item in groupResizeUi.handles" :key="item.handle" class="group-resize-handle-group">
            <circle
              class="group-resize-hit"
              data-group-resize-handle
              :data-resize="item.handle"
              :cx="item.x"
              :cy="item.y"
              :r="groupResizeUi.hitR"
              @pointerdown="onGroupResizeStart(item.handle, $event)"
            />
            <rect
              class="group-resize-handle"
              :x="item.x - groupResizeUi.size / 2"
              :y="item.y - groupResizeUi.size / 2"
              :width="groupResizeUi.size"
              :height="groupResizeUi.size"
              pointer-events="none"
            />
          </g>
        </g>
        <g
          v-for="label in labels"
          :key="label.id"
          v-show="label.at && label.visible"
          class="label-group"
          @pointerdown="onLabelDown(label.id, $event)"
        >
          <circle class="label-hit" :cx="label.at?.x ?? 0" :cy="label.at?.y ?? 0" :r="labelHitRadius(label)" />
          <g
            v-if="label.format === 'latex' && label.math?.ok && label.at"
            class="label math"
            :transform="`translate(${label.at.x + label.anchorDx}, ${label.at.y})`"
            pointer-events="none"
            v-html="label.math.svg"
          />
          <g
            v-else-if="label.format === 'markdown' && label.formatted?.ok && label.at"
            class="label formatted"
            :transform="`translate(${label.at.x + label.anchorDx}, ${label.at.y})`"
            pointer-events="none"
            v-html="label.formatted.svg"
          />
          <g
            v-else-if="label.format === 'plain' && label.plain?.ok && label.at"
            class="label formatted"
            :transform="`translate(${label.at.x + label.anchorDx}, ${label.at.y})`"
            pointer-events="none"
            v-html="label.plain.svg"
          />
          <text
            v-else
            class="label"
            :class="{
              compact: Boolean(label.fontSize && label.fontSize < 12),
              'math-fallback': label.format === 'latex' || label.format === 'markdown',
            }"
            :x="label.at?.x"
            :y="label.at?.y"
            :text-anchor="label.textAlign === 'center' ? 'middle' : label.textAlign === 'right' ? 'end' : 'start'"
            :style="label.fontSize ? { fontSize: `${label.fontSize}px` } : undefined"
          >{{ label.text }}</text>
        </g>
      </svg>
    </div>
    </div>
    <aside v-show="!props.benchWorkspace || benchPanelsOpen" class="props" tabindex="-1" @pointerdown="onEditorChromePointerDown">
      <p>Properties</p>
      <template v-if="mixedSelectionInspector">
        <p data-universal-mixed-inspector>{{ mixedSelectionInspector.total }} objects selected (mixed)</p>
        <p class="hint" data-universal-mixed-inspector-detail>
          {{ mixedSelectionInspector.blocks }} blocks · {{ mixedSelectionInspector.paths }} paths ·
          {{ mixedSelectionInspector.strokes }} strokes
        </p>
        <div class="mixed-lock-actions" data-universal-mixed-lock-actions>
          <button type="button" data-universal-lock-all @click="runUniversalLockUnlock(true)">Lock all</button>
          <button type="button" data-universal-unlock-all @click="runUniversalLockUnlock(false)">Unlock all</button>
        </div>
      </template>
      <template v-else-if="activeGroup">
        <p data-group-inspector>Group</p>
        <label>
          Name
          <input data-group-name :value="activeGroup.name" @change="commitActiveGroupName" />
        </label>
        <p class="hint" data-group-member-count>{{ activeGroup.blockIds.length }} members · Alt+click selects one member</p>
      </template>
      <template
        v-if="!mixedSelectionInspector && !activeSymbol && !oneBlock && !activeGroup && !graphicPathInspector && !strokeInspector"
      >
        <p class="hint">Arrowheads (whole sheet)</p>
        <label>
          Diagram default
          <select data-diagram-arrow-default :value="diagramArrowDefault" @change="commitDiagramArrowDefault">
            <option value="none">None</option>
            <option value="automatic">Automatic</option>
          </select>
        </label>
        <p class="hint">You can set Automatic anytime. Arrows appear once a net has one out and at least one in port. Legacy sheets default to None.</p>
        <p class="hint">Port markers (P7a)</p>
        <label>
          Port marker visibility
          <select data-diagram-port-marker-visibility :value="diagramPortMarkerMode" @change="commitDiagramPortMarkerVisibility">
            <option value="always">Always</option>
            <option value="interactive">Interactive</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <p class="hint">Hides filled port circles only — hit areas, leads, junctions and wires are unchanged.</p>
      </template>
      <template v-if="selectedNet && !activePort && !oneBlock">
        <p data-wire-inspector>Wire</p>
        <label>Name <input data-wire-name :value="selectedNet.name" @change="commitNetName" /></label>
        <p class="hint" data-wire-net-id>Net id {{ selectedNet.id }}</p>
        <p class="hint" data-wire-net-info>{{ wireInspectorSummary }}</p>
        <p class="hint">This segment</p>
        <label v-if="selectedWireSegment">
          Segment arrowheads
          <select data-segment-arrowheads :value="selectedSegmentArrowOverride" @change="commitSegmentArrowOverride">
            <option value="inherit">Inherit diagram default</option>
            <option value="none">None</option>
            <option value="automatic">Automatic</option>
            <option value="start">Start</option>
            <option value="end">End</option>
            <option value="both">Both</option>
          </select>
        </label>
        <p v-if="selectedWireSegment" class="hint" data-effective-arrow-mode>Effective mode: {{ selectedSegmentEffectiveArrowMode }}</p>
        <button
          v-if="selectedWireSegment && selectedSegmentArrowOverride !== 'inherit'"
          type="button"
          data-reset-segment-arrowheads
          @click="resetSegmentArrowOverride"
        >
          Reset to inherit
        </button>
        <p
          v-if="selectedNameCollision"
          class="hint"
          data-wire-name-collision
        >Name "{{ selectedNameCollision.name }}" is used {{ selectedNameCollision.count }} times on this sheet. Rename-join or merge to make one net.</p>
        <p class="hint">Name label</p>
        <template v-if="selectedSegmentHasNameLabel">
          <label>
            Display
            <select data-wire-display-mode :value="selectedLabelUsesCustomDisplay ? 'custom' : 'net'" @change="commitLabelDisplayMode">
              <option value="net">Use net name</option>
              <option value="custom">Custom display label</option>
            </select>
          </label>
          <template v-if="selectedLabelUsesCustomDisplay">
            <label>
              Text format
              <select data-wire-text-format :value="selectedLabelTextFormat" @change="commitLabelTextFormat">
                <option value="plain">Plain Text</option>
                <option value="latex">LaTeX</option>
                <option value="markdown">Markdown</option>
              </select>
            </label>
            <label>
              Display text
              <textarea
                v-if="selectedLabelTextFormat !== 'plain'"
                data-wire-display-text
                :rows="selectedLabelTextFormat === 'latex' ? 2 : 5"
                :value="selectedLabelDisplayText"
                :placeholder="selectedLabelTextFormat === 'latex' ? '\\\\sqrt{2E_b/T_b}' : '**Title**\\n$x$'"
                @change="commitLabelDisplayText"
              />
              <input
                v-else
                data-wire-display-text
                :value="selectedLabelDisplayText"
                placeholder="e.g. cos(ω₀t)"
                @change="commitLabelDisplayText"
              />
            </label>
            <div
              v-if="selectedLabelTextFormat === 'latex'"
              class="math-preview"
              data-wire-math-preview
            >
              <p class="hint">Preview</p>
              <div
                v-if="mathPreview?.ok"
                class="math-preview-svg"
                v-html="mathPreview.svg"
              />
              <p v-else-if="mathPreview && !mathPreview.ok" class="hint math-error" data-wire-math-error>
                {{ mathPreview.error }}
              </p>
              <p v-else class="hint">Typesetting…</p>
            </div>
            <template v-if="selectedLabelUsesCustomDisplay && selectedLabelDisplayText.trim().length > 0">
              <p class="hint">Typography</p>
              <label>
                Alignment
                <select data-label-text-align :value="selectedLabelDisplayAlign" @change="commitLabelTypographyAlign">
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label>
                Font size
                <input
                  data-label-font-size
                  type="number"
                  min="8"
                  max="48"
                  step="1"
                  :value="selectedLabelDisplayEm"
                  @change="commitLabelTypographySize"
                />
              </label>
              <button type="button" data-reset-label-typography @click="resetLabelTypographyAction">Reset typography</button>
            </template>
            <div
              v-if="selectedLabelTextFormat === 'markdown' && selectedLabelDisplayText.trim().length > 0"
              class="math-preview"
              data-wire-formatted-preview
            >
              <p class="hint">Preview</p>
              <div
                v-if="formattedPreview?.ok"
                class="math-preview-svg formatted-preview-host"
                v-html="formattedPreview.svg"
              />
              <p v-else-if="formattedPreview && !formattedPreview.ok" class="hint math-error">
                {{ formattedPreview.error }}
              </p>
              <p v-else class="hint">Typesetting…</p>
            </div>
            <div
              v-if="selectedLabelTextFormat === 'plain' && selectedLabelDisplayText.trim().length > 0"
              class="math-preview"
              data-wire-plain-preview
            >
              <p class="hint">Preview</p>
              <div
                v-if="plainPreview?.ok"
                class="math-preview-svg formatted-preview-host"
                v-html="plainPreview.svg"
              />
              <p v-else-if="plainPreview && !plainPreview.ok" class="hint math-error">
                {{ plainPreview.error }}
              </p>
              <p v-else class="hint">Typesetting…</p>
            </div>
          </template>
          <label class="check">
            <input data-wire-show-label type="checkbox" :checked="selectedSegmentLabelsVisible" @change="commitSegmentLabelsVisible" />
            Show label
          </label>
          <button type="button" data-remove-name-label @click="removeSelectedNameLabel">Remove name label</button>
          <button
            type="button"
            data-reset-label-position
            :disabled="!selectedSegmentHasLabelShift"
            @click="resetSelectedLabelPosition"
          >
            Reset label position
          </button>
        </template>
        <button v-else type="button" data-add-name-label @click="addLabel">Add name label</button>
        <button type="button" @click="beginMerge">Merge</button>
        <button
          v-if="selectedNameCollision"
          type="button"
          data-merge-by-name
          @click="mergeSelectedByName"
        >Merge all with this name</button>
        <button type="button" @click="routeSelected('auto')">Auto route</button>
        <button type="button" @click="routeSelected('manual')">Keep manual</button>
      </template>
      <p
        v-if="sheetNameCollisions.length && !(selectedNet && !activePort && !oneBlock)"
        class="hint"
        data-sheet-name-collisions
      >{{ sheetNameCollisions.length }} duplicate net name{{ sheetNameCollisions.length === 1 ? '' : 's' }} on this sheet.</p>
      <section v-if="project" class="components" data-interface-editor>
        <p>Components</p>
        <p class="hint" data-undo-rule>One undo history for this project. Sheet and component edits share it.</p>
        <label>Component <input v-model="componentName" data-component-name /></label>
        <button type="button" data-new-component @click="createAbstract">New component</button>
        <button
          v-for="item in project.components"
          :key="item.id"
          type="button"
          :data-component-id="item.id"
          :data-component-kind="item.implementation.kind"
          :class="{ on: item.id === interfaceFocus }"
          @click="focusComponent(item.id)"
        >{{ item.name }} <span v-if="instancesOf(project, item.id).length">({{ instancesOf(project, item.id).length }})</span></button>
        <template v-if="focusedComponent">
          <button type="button" data-rename-component @click="renameFocused">Rename component</button>
          <button type="button" data-place-component @click="placeFocused">Place on sheet</button>
          <button type="button" data-duplicate-component @click="duplicateFocused">Duplicate definition</button>
          <button type="button" data-delete-component @click="deleteFocused">Delete</button>
          <p v-if="componentUses.length === 0" class="hint" data-component-unused>Not used.</p>
          <p v-for="use in componentUses" :key="`${use.documentId}:${use.blockId}`" class="hint" :data-component-use="use.blockId">{{ use.name }}</p>
          <button type="button" data-create-impl :disabled="focusedComponent.implementation.kind !== 'none'" @click="makeImplementation">Create implementation</button>
          <label>Port <input v-model="interfaceName" data-port-name /></label>
          <label>Side
            <select v-model="interfaceSide" data-port-side>
              <option value="left">left</option>
              <option value="right">right</option>
              <option value="top">top</option>
              <option value="bottom">bottom</option>
            </select>
          </label>
          <button type="button" data-add-port @click="addLogicalPort">Add port</button>
          <div v-for="port in focusedComponent.ports" :key="port.id" class="port-row" :data-interface-port="port.id">
            <input :value="port.name" @change="renameLogical(port.id, $event)" />
            <button type="button" @click="shiftLogical(port.id, -1)">Up</button>
            <button type="button" @click="shiftLogical(port.id, 1)">Down</button>
            <button type="button" data-remove-port @click="removeLogical(port.id)">Remove</button>
            <button type="button" data-add-pin @click="pinLogical(port.id)">Add pin</button>
            <select :value="focusedComponent.bindings.find((item) => item.interfacePortId === port.id)?.symbolPortId ?? ''" @change="bindLogical(port.id, $event)">
              <option value="">Unbound</option>
              <option v-for="pin in symbolPins" :key="pin.id" :value="pin.id">{{ pin.name }}</option>
            </select>
          </div>
          <p v-for="note in interfaceNotes" :key="note.message" class="hint" data-interface-note>{{ note.message }}</p>
        </template>
        <section class="hierarchy-ops" data-hierarchy-ops aria-label="Hierarchy">
          <p>Hierarchy</p>
          <p class="hint">Make Hierarchy needs two or more selected blocks on this sheet.</p>
          <button type="button" data-make-hierarchy :disabled="selected.size < 2" @click="proposeMakeHierarchy">Make Hierarchy</button>
          <div v-if="extractPlan" class="extract-plan" data-make-hierarchy-preview :data-extract-ok="extractPlan.ok">
            <p v-if="!extractPlan.ok">{{ extractPlan.message }}</p>
            <template v-else>
              <label>Component name <input v-model="componentName" data-make-hierarchy-name /></label>
              <p v-for="port in extractPlan.ports" :key="port.netId" class="hint" :data-extract-port="port.name">{{ port.name }} on the {{ port.side }}, from net {{ port.netName || port.netId }}</p>
              <p v-if="extractPlan.ports.length === 0" class="hint">No nets cross the selection boundary.</p>
              <p v-for="(note, index) in extractPlan.notes" :key="index" class="hint">{{ note }}</p>
              <button type="button" data-make-hierarchy-confirm @click="confirmMakeHierarchy">Make Hierarchy</button>
            </template>
            <button type="button" data-make-hierarchy-cancel @click="extractPlan = null">Cancel</button>
          </div>
          <button type="button" data-flatten-hierarchy :disabled="!expandTarget" @click="proposeFlatten">Flatten Hierarchy</button>
          <div v-if="expandPlan" class="extract-plan" data-flatten-hierarchy-preview :data-expand-ok="expandPlan.ok">
            <p v-if="!expandPlan.ok">{{ expandPlan.message }}</p>
            <template v-else>
              <p class="hint">{{ expandPlan.moving.join(', ') || 'No inner blocks' }}</p>
              <p v-for="(note, index) in expandPlan.notes" :key="index" class="hint">{{ note }}</p>
              <button type="button" data-flatten-hierarchy-confirm @click="confirmFlatten">Flatten Hierarchy</button>
            </template>
            <button type="button" data-flatten-hierarchy-cancel @click="expandPlan = null">Cancel</button>
          </div>
          <button type="button" data-make-unique :disabled="!canMakeUnique" @click="startMakeUniqueFromSelection">Make Unique</button>
        </section>
      </section>
      <p v-if="sharedLabel" class="hint">{{ sharedLabel }}</p>
      <template v-if="activePort">
        <label>Port <input :value="activePort.name" data-port-instance-name @change="commitPortName" /></label>
        <label>
          Direction
          <select data-port-direction :value="activePortEffectiveDirection" @change="commitPortDirection">
            <option value="unspecified">Unspecified</option>
            <option value="in">Input</option>
            <option value="out">Output</option>
            <option value="inout">Bidirectional</option>
          </select>
        </label>
        <p v-if="activePortDirectionHint" class="hint" data-port-direction-hint>{{ activePortDirectionHint }}</p>
        <label>Side
          <select :value="activePort.side" data-port-instance-side @change="commitPortSide">
            <option value="left">left</option>
            <option value="right">right</option>
            <option value="top">top</option>
            <option value="bottom">bottom</option>
          </select>
        </label>
        <label>Position <input :value="activePort.t ?? 0.5" data-port-instance-t type="number" min="0" max="1" step="0.05" @change="commitPortT" /></label>
        <button type="button" data-delete-port @click="deleteActivePort">Delete port</button>
        <p class="hint">{{ activePort.placed ? 'This instance keeps its own position.' : 'The symbol pin supplies the position.' }}</p>
      </template>
      <template v-else-if="strokeInspector">
        <p data-stroke-inspector>Freehand stroke</p>
        <p class="hint" data-stroke-inspector-count>
          {{
            strokeInspector.count === 1
              ? 'Stroke'
              : `${strokeInspector.count} strokes selected`
          }}
        </p>
        <p v-if="strokeInspector.sampleCount !== null" class="hint" data-stroke-inspector-samples>
          Samples: {{ strokeInspector.sampleCount }}
        </p>
        <StrokeAppearancePanel
          v-if="appearanceStrokeSelection"
          :strokes="appearanceStrokeSelection"
          :host="appearanceGestureHost"
          :colour-gesture="strokeAppearanceGestures.colour"
          :opacity-gesture="strokeAppearanceGestures.opacity"
          :brush-gesture="strokeAppearanceGestures.brush"
          :live-preview-targets="strokeLivePreviewTargets"
          v-bind="strokeAppearanceApply(appearanceStrokeSelection.map((s) => s.id))"
          :on-reset="resetStrokeAppearanceUi"
        />
        <label data-stroke-inspector-locked>
          <input
            data-stroke-inspector-locked-input
            type="checkbox"
            :checked="strokeLockMixed.checked"
            :disabled="strokeLockMixed.disabled"
            @change="commitStrokesLocked($event)"
          />
          Locked
        </label>
        <p v-if="strokeLockMixed.indeterminate" class="hint" data-stroke-lock-mixed>
          Mixed lock state — toggle sets all selected strokes.
        </p>
        <p class="hint">Alt+click selects locked strokes for unlock, copy, or duplicate.</p>
        <p v-if="selectedStrokeIds.size === 1" class="hint" data-stroke-wire-convert-hint>
          Wire convert (toolbar): orthogonalize this sketch into a net; locked strokes cannot be converted.
        </p>
      </template>
      <template v-else-if="graphicPathInspector">
        <p data-graphic-path-inspector>Graphic path</p>
        <p class="hint" data-graphic-path-kind>
          {{
            graphicPathInspector.count === 1
              ? graphicPathInspector.kind
              : `${graphicPathInspector.count} paths selected`
          }}
        </p>
        <p v-if="graphicPathInspector.vertexCount !== null" class="hint" data-graphic-path-vertices>
          Vertices: {{ graphicPathInspector.vertexCount }}
        </p>
        <GraphicPathAppearancePanel
          v-if="appearanceGraphicPathSelection"
          :paths="appearanceGraphicPathSelection"
          :path-stroke-live-preview-targets="pathStrokeLivePreviewTargets"
          :path-fill-live-preview-targets="pathFillLivePreviewTargets"
          :host="appearanceGestureHost"
          :stroke-colour-gesture="pathAppearanceGestures.strokeColour"
          :stroke-opacity-gesture="pathAppearanceGestures.strokeOpacity"
          :stroke-width-gesture="pathAppearanceGestures.strokeWidth"
          :fill-colour-gesture="pathAppearanceGestures.fillColour"
          :fill-opacity-gesture="pathAppearanceGestures.fillOpacity"
          :marker-start-size-gesture="pathAppearanceGestures.markerStartSize"
          :marker-end-size-gesture="pathAppearanceGestures.markerEndSize"
          v-bind="graphicPathAppearanceApply(appearanceGraphicPathSelection.map((p) => p.id))"
          :on-reset="resetGraphicPathAppearance"
        />
        <label data-graphic-path-inspector-locked>
          <input
            data-graphic-path-inspector-locked-input
            type="checkbox"
            :checked="graphicPathLockMixed.checked"
            :disabled="graphicPathLockMixed.disabled"
            @change="commitGraphicPathsLocked($event)"
          />
          Locked
        </label>
        <p v-if="graphicPathLockMixed.indeterminate" class="hint" data-graphic-path-lock-mixed>
          Mixed lock state — toggle sets all selected paths.
        </p>
        <p class="hint">Alt+click selects locked paths for unlock, copy, or duplicate.</p>
      </template>
      <template v-else-if="appearanceBlockSelection && selected.size > 1">
        <BlockAppearancePanel
          :blocks="appearanceBlockSelection"
          :host="appearanceGestureHost"
          :fill-colour-gesture="blockAppearanceGestures.fillColour"
          :fill-opacity-gesture="blockAppearanceGestures.fillOpacity"
          :stroke-colour-gesture="blockAppearanceGestures.strokeColour"
          :stroke-opacity-gesture="blockAppearanceGestures.strokeOpacity"
          :stroke-width-gesture="blockAppearanceGestures.strokeWidth"
          :block-fill-live-preview-targets="blockFillLivePreviewTargets"
          :block-stroke-live-preview-targets="blockStrokeLivePreviewTargets"
          v-bind="blockAppearanceApply(appearanceBlockSelection.map((b) => b.id))"
          :on-reset="resetBlockAppearanceUi"
        />
      </template>
      <template v-else-if="oneBlock">
        <section class="block-properties" data-properties-instance aria-label="Instance">
          <p class="hint">Instance</p>
          <label>Instance name <input :value="oneBlock.name" data-block-name data-instance-name @change="commitName" /></label>
        </section>
        <section v-if="selectedBlockComponent" class="block-properties" data-properties-component aria-label="Component">
          <p class="hint">Component</p>
          <p v-if="!renameComponentFromInstance" class="hint" data-component-definition-name>
            Component name: <strong>{{ selectedBlockComponent.name }}</strong>
          </p>
          <p v-if="!renameComponentFromInstance" class="hint" data-component-instance-count>
            {{ selectedComponentInstanceCount }} instance{{ selectedComponentInstanceCount === 1 ? '' : 's' }} in project
          </p>
          <p v-if="selectedBlockSymbolName" class="hint" data-symbol-definition-name>Symbol name: {{ selectedBlockSymbolName }}</p>
          <template v-if="renameComponentFromInstance">
            <label>
              Component name
              <input v-model="renameComponentDraft" data-rename-component-name />
            </label>
            <p v-if="selectedComponentInstanceCount > 1" class="hint" data-rename-component-shared-hint>
              This renames the shared definition used by {{ selectedComponentInstanceCount }} instances. Instance names stay unchanged.
            </p>
            <button type="button" data-rename-component-confirm @click="confirmRenameComponentFromInstance">Rename component</button>
            <button type="button" data-rename-component-cancel @click="cancelRenameComponentFromInstance">Cancel</button>
          </template>
          <template v-else>
            <button type="button" data-rename-component-from-instance @click="beginRenameComponentFromInstance">Rename component…</button>
            <button type="button" data-make-unique-from-instance :disabled="!canMakeUnique" @click="startMakeUniqueFromSelection">Make Unique…</button>
            <button
              type="button"
              data-open-implementation
              :disabled="selectedBlockComponent.implementation.kind !== 'diagram'"
              @click="openSelectedImplementation"
            >
              Open implementation
            </button>
          </template>
        </section>
        <p class="hint">Arrangement (P6)</p>
        <label>
          Layer
          <select data-block-render-layer :value="oneBlock.renderLayer ?? 'normal'" @change="commitBlockRenderLayer">
            <option value="background">Background</option>
            <option value="normal">Normal</option>
            <option value="foreground">Foreground</option>
          </select>
        </label>
        <label>
          Role
          <select data-block-diagram-role :value="oneBlock.diagramRole === 'decorative' ? 'decorative' : 'functional'" @change="commitBlockDiagramRole">
            <option value="functional">Functional</option>
            <option value="decorative">Decorative</option>
          </select>
        </label>
        <div class="stack-actions">
          <button type="button" data-stack-front @click="runStackOrder('front')">Bring to front</button>
          <button type="button" data-stack-forward @click="runStackOrder('forward')">Forward</button>
          <button type="button" data-stack-backward @click="runStackOrder('backward')">Backward</button>
          <button type="button" data-stack-back @click="runStackOrder('back')">Send to back</button>
        </div>
        <p class="hint">Stack commands apply within the current layer. Shift+place a portless symbol as a background frame.</p>
        <label class="check">
          <input data-block-locked type="checkbox" :checked="oneBlock.locked === true" @change="commitBlockLocked" />
          Lock position (Alt+click to select when locked)
        </label>
        <label class="check">
          <input data-block-show-name type="checkbox" :checked="oneBlock.showName !== false" @change="commitBlockVisibility('showName', $event)" />
          Show instance name
        </label>
        <label>
          Name offset X
          <input
            data-block-name-offset-x
            type="number"
            step="1"
            :value="oneBlock.nameOffset?.x ?? 0"
            :disabled="oneBlock.showName === false"
            @change="commitNameOffsetAxis('x', $event)"
          />
        </label>
        <label>
          Name offset Y
          <input
            data-block-name-offset-y
            type="number"
            step="1"
            :value="oneBlock.nameOffset?.y ?? 0"
            :disabled="oneBlock.showName === false"
            @change="commitNameOffsetAxis('y', $event)"
          />
        </label>
        <button
          type="button"
          data-block-reset-name-position
          :disabled="!oneBlock.nameOffset"
          @click="resetNamePosition"
        >
          Reset name position
        </button>
        <p class="hint">Drag instance name on a selected block to reposition.</p>
        <p class="hint" data-properties-appearance>Appearance</p>
        <label>
          Text format
          <select data-block-text-format :value="selectedBlockTextFormat" @change="commitBlockTextFormat">
            <option value="plain">Plain Text</option>
            <option value="latex">LaTeX</option>
            <option value="markdown">Markdown</option>
          </select>
        </label>
        <label>
          Display text
          <textarea
            data-block-display-text
            :rows="selectedBlockTextFormat === 'plain' ? 3 : 5"
            :value="oneBlock.displayText ?? ''"
            :placeholder="selectedBlockTextFormat === 'latex' ? 'y(t)=K\\cdot x(t)' : selectedBlockTextFormat === 'markdown' ? '**Title**\\n$math$' : 'Multiline plain text'"
            @change="commitDisplayText"
          />
        </label>
        <template v-if="(oneBlock.displayText?.trim().length ?? 0) > 0">
          <p class="hint">Typography</p>
          <label>
            Alignment
            <select data-block-text-align :value="selectedBlockDisplayAlign" @change="commitBlockTypographyAlign">
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label>
            Font size
            <input
              data-block-font-size
              type="number"
              min="8"
              max="48"
              step="1"
              :value="selectedBlockDisplayEm"
              @change="commitBlockTypographySize"
            />
          </label>
          <button type="button" data-reset-block-typography @click="resetBlockTypographyAction">Reset typography</button>
        </template>
        <div
          v-if="selectedBlockTextFormat === 'latex' && (oneBlock.displayText?.trim().length ?? 0) > 0"
          class="math-preview"
          data-block-math-preview
        >
          <p class="hint">Preview</p>
          <div
            v-if="blockMathPreview?.ok"
            class="math-preview-svg"
            v-html="blockMathPreview.svg"
          />
          <p v-else-if="blockMathPreview && !blockMathPreview.ok" class="hint math-error" data-block-math-error>
            {{ blockMathPreview.error }}
          </p>
          <p v-else class="hint">Typesetting…</p>
        </div>
        <div
          v-if="selectedBlockTextFormat === 'markdown' && (oneBlock.displayText?.trim().length ?? 0) > 0"
          class="math-preview"
          data-block-formatted-preview
        >
          <p class="hint">Preview</p>
          <div
            v-if="blockFormattedPreview?.ok"
            class="math-preview-svg formatted-preview-host"
            v-html="blockFormattedPreview.svg"
          />
          <p v-else-if="blockFormattedPreview && !blockFormattedPreview.ok" class="hint math-error">
            {{ blockFormattedPreview.error }}
          </p>
          <p v-else class="hint">Typesetting…</p>
        </div>
        <div
          v-if="selectedBlockTextFormat === 'plain' && (oneBlock.displayText?.trim().length ?? 0) > 0"
          class="math-preview"
          data-block-plain-preview
        >
          <p class="hint">Preview</p>
          <div
            v-if="blockPlainPreview?.ok"
            class="math-preview-svg formatted-preview-host"
            v-html="blockPlainPreview.svg"
          />
          <p v-else-if="blockPlainPreview && !blockPlainPreview.ok" class="hint math-error">
            {{ blockPlainPreview.error }}
          </p>
          <p v-else class="hint">Typesetting…</p>
        </div>
        <label class="check">
          <input data-block-show-display type="checkbox" :checked="oneBlock.showDisplayText !== false" @change="commitBlockVisibility('showDisplayText', $event)" />
          Show display text
        </label>
        <label>
          Text offset X
          <input
            data-block-display-offset-x
            type="number"
            step="1"
            :value="oneBlock.displayTextOffset?.x ?? 0"
            :disabled="!oneBlock.displayText || oneBlock.showDisplayText === false"
            @change="commitDisplayTextOffsetAxis('x', $event)"
          />
        </label>
        <label>
          Text offset Y
          <input
            data-block-display-offset-y
            type="number"
            step="1"
            :value="oneBlock.displayTextOffset?.y ?? 0"
            :disabled="!oneBlock.displayText || oneBlock.showDisplayText === false"
            @change="commitDisplayTextOffsetAxis('y', $event)"
          />
        </label>
        <button
          type="button"
          data-block-reset-display-position
          :disabled="!oneBlock.displayTextOffset"
          @click="resetDisplayTextPosition"
        >
          Reset text position
        </button>
        <p class="hint">Drag display text on a selected block to reposition; reset restores centre.</p>
        <label class="check">
          <input data-block-show-ports type="checkbox" :checked="oneBlock.showPortNames !== false" @change="commitBlockVisibility('showPortNames', $event)" />
          Show port names
        </label>
        <BlockAppearancePanel
          v-if="appearanceBlockSelection"
          :blocks="appearanceBlockSelection"
          :host="appearanceGestureHost"
          :fill-colour-gesture="blockAppearanceGestures.fillColour"
          :fill-opacity-gesture="blockAppearanceGestures.fillOpacity"
          :stroke-colour-gesture="blockAppearanceGestures.strokeColour"
          :stroke-opacity-gesture="blockAppearanceGestures.strokeOpacity"
          :stroke-width-gesture="blockAppearanceGestures.strokeWidth"
          :block-fill-live-preview-targets="blockFillLivePreviewTargets"
          :block-stroke-live-preview-targets="blockStrokeLivePreviewTargets"
          v-bind="blockAppearanceApply(appearanceBlockSelection.map((b) => b.id))"
          :on-reset="resetBlockAppearanceUi"
        />
        <label>X <input :value="oneBlock.x" type="number" @change="commitNumber('x', $event)" /></label>
        <label>Y <input :value="oneBlock.y" type="number" @change="commitNumber('y', $event)" /></label>
        <label>Width <input :value="oneBlock.width" type="number" @change="commitNumber('width', $event)" /></label>
        <label>Height <input :value="oneBlock.height" type="number" @change="commitNumber('height', $event)" /></label>
      </template>
      <p
        v-else-if="!selectedNet && !mixedSelectionInspector && canonicalSelection.length > 0 && selected.size === canonicalSelection.length"
        class="hint"
        data-block-only-selection-count
      >
        {{ canonicalSelection.length }} block{{ canonicalSelection.length === 1 ? '' : 's' }} selected
      </p>
      <button
        v-if="oneBlock?.symbolId && !oneBlock.componentId"
        type="button"
        data-save-block-as-library-symbol
        @click="saveSelectedBlockAsLibrarySymbol"
      >
        Save block as library symbol
      </button>
      <button v-if="oneBlock?.symbolId" @click="separateInstance">Separate definition</button>
      <button v-if="oneBlock?.symbolId || activeSymbol" @click="compareWithLibrary">Compare library</button>
      <div
        v-if="updatePreview && currentUpdateSymbol && previewLibrarySymbol"
        class="update-preview"
        :data-changes="updatePreview.changes.length"
        :data-instances="updatePreview.instanceIds.length"
        :data-connections="updatePreview.connectionCount"
        :data-conflicts="updatePreview.conflicts.length"
      >
        <p>Update from library</p>
        <p class="hint">Revision {{ updatePreview.fromRevision ?? 'none' }} to {{ updatePreview.toRevision ?? 'none' }}</p>
        <p class="hint">{{ updatePreview.instanceIds.length }} instances, {{ updatePreview.connectionCount }} connections</p>
        <div class="preview-row">
          <svg :viewBox="`0 0 ${currentUpdateSymbol.width} ${currentUpdateSymbol.height}`" width="88" height="64">
            <SymbolFace :width="currentUpdateSymbol.width" :height="currentUpdateSymbol.height" :shapes="currentUpdateSymbol.shapes" :labels="currentUpdateSymbol.labels" :pins="facePins(currentUpdateSymbol)" :leads="faceLeads(currentUpdateSymbol)" :assets="doc.assets" />
          </svg>
          <svg :viewBox="`0 0 ${previewLibrarySymbol.width} ${previewLibrarySymbol.height}`" width="88" height="64">
            <SymbolFace :width="previewLibrarySymbol.width" :height="previewLibrarySymbol.height" :shapes="previewLibrarySymbol.shapes" :labels="previewLibrarySymbol.labels" :pins="facePins(previewLibrarySymbol)" :leads="faceLeads(previewLibrarySymbol)" :assets="previewLibraryAssets" />
          </svg>
        </div>
        <p v-if="updatePreview.changes.length === 0" class="hint">No content changes.</p>
        <p v-for="(change, index) in updatePreview.changes" :key="index" class="hint">{{ change.detail }}</p>
        <p v-for="conflict in updatePreview.conflicts" :key="conflict.portId" class="hint">
          {{ conflict.blockName }} / {{ conflict.portName }} stays on net {{ conflict.netName ?? 'unnamed' }} unless you assign it after the update.
        </p>
        <button @click="cancelUpdate">Cancel</button>
        <button @click="confirmUpdate">Update all instances</button>
      </div>
      <template v-if="diagnostics.length">
        <p>Symbol diagnosis</p>
        <div v-for="item in diagnostics" :key="`${item.instanceId}-${item.portId}`">
          <p class="hint">{{ item.message }}</p>
          <template v-if="item.portId">
            <select :value="rebindChoice[item.portId] ?? ''" @change="chooseRebind(item.portId, $event)">
              <option value="">Choose a port</option>
              <option v-for="port in replacementPorts(item.instanceId, item.portId)" :key="port.id" :value="port.id">{{ port.name }}</option>
            </select>
            <button @click="leaveConflict">Leave</button>
            <button @click="assignConflict(item.portId)">Assign</button>
            <button @click="removeConflict(item.portId)">Remove wire</button>
          </template>
        </div>
      </template>
    </aside>
    <footer tabindex="-1" @pointerdown="onEditorChromePointerDown">
      <p class="status">{{ status }}</p>
    </footer>
    <div v-if="contextMenu" class="menu-back" @pointerdown="contextMenu = null">
      <div class="context-menu" data-context-menu :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }" @pointerdown.stop>
        <template v-if="contextMenu.kind === 'graphicPath'">
          <button type="button" data-graphic-path-context-lock @click="runGraphicPathContextLock(true)">Lock</button>
          <button type="button" data-graphic-path-context-unlock @click="runGraphicPathContextLock(false)">Unlock</button>
          <button type="button" data-graphic-path-context-duplicate @click="runGraphicPathContextDuplicate">Duplicate</button>
        </template>
        <template v-else-if="contextMenu.kind === 'block'">
          <button v-if="blockContextOpenLabel" type="button" data-context-action @click="runContextAction">{{ blockContextOpenLabel }}</button>
          <button
            v-if="selected.size >= 2"
            type="button"
            data-group-action="group"
            @click="groupSelection(); contextMenu = null"
          >
            Group
          </button>
          <button
            v-if="canUngroupSelection"
            type="button"
            data-group-action="ungroup"
            @click="ungroupSelection(); contextMenu = null"
          >
            Ungroup
          </button>
          <button
            v-if="canDuplicateSelection"
            type="button"
            data-context-duplicate
            data-duplicate-selection
            @click="duplicateSelection(); contextMenu = null"
          >
            Duplicate
          </button>
          <button
            v-if="project && selected.size >= 2"
            type="button"
            data-make-hierarchy
            @click="proposeMakeHierarchy(); contextMenu = null"
          >
            Make Hierarchy
          </button>
          <button
            v-if="blockSupportsFlatten(contextMenu.blockId)"
            type="button"
            data-flatten-hierarchy
            @click="proposeFlattenForBlock(contextMenu.blockId)"
          >
            Flatten Hierarchy
          </button>
          <button
            v-if="blockSupportsMakeUnique(contextMenu.blockId)"
            type="button"
            data-make-unique
            @click="openMakeUniqueDialog(contextMenu.blockId)"
          >
            Make Unique
          </button>
          <p class="hint">Arrange</p>
          <button type="button" data-stack-front @click="selected = new Set([contextMenu.blockId]); runStackOrder('front'); contextMenu = null">Bring to front</button>
          <button type="button" data-stack-forward @click="selected = new Set([contextMenu.blockId]); runStackOrder('forward'); contextMenu = null">Bring forward</button>
          <button type="button" data-stack-backward @click="selected = new Set([contextMenu.blockId]); runStackOrder('backward'); contextMenu = null">Send backward</button>
          <button type="button" data-stack-back @click="selected = new Set([contextMenu.blockId]); runStackOrder('back'); contextMenu = null">Send to back</button>
        </template>
        <template v-else-if="contextMenu.kind === 'stage'">
          <button type="button" data-context-action="paste-copy-again" title="Repeats the last Diagram Lab copy with stacking offset (not the OS clipboard)" @click="runStageContextPaste">
            Paste copy again
          </button>
          <button type="button" data-context-action="select" @click="chooseEditorTool('select'); contextMenu = null">Select tool</button>
        </template>
      </div>
    </div>
    <div v-if="makeUniqueDialog" class="menu-back" data-make-unique-dialog @pointerdown.self="makeUniqueDialog = null">
      <div class="open-as" role="dialog" aria-label="Make Unique" @pointerdown.stop>
        <p>Make Unique</p>
        <p class="hint">Other instances keep the shared definition.</p>
        <label>Definition name <input v-model="makeUniqueDialog.name" data-make-unique-name /></label>
        <button type="button" data-make-unique-confirm @click="confirmMakeUnique">Make Unique</button>
        <button type="button" data-make-unique-cancel @click="makeUniqueDialog = null">Cancel</button>
      </div>
    </div>
    <div v-if="openAsBlock" class="menu-back" data-open-as @pointerdown.self="dismissOpenAs">
      <div class="open-as" role="dialog" aria-label="Open as">
        <p>Open as</p>
        <button type="button" data-open-as-diagram @click="confirmOpenAs">Block diagram</button>
        <button type="button" data-open-as-fsm disabled>State machine (FSM)</button>
        <button type="button" data-open-as-vhdl disabled>VHDL text</button>
        <button type="button" data-open-as-sv disabled>SystemVerilog text</button>
        <button type="button" data-open-as-cancel @click="dismissOpenAs">Cancel</button>
      </div>
    </div>
    <div v-if="preferencesOpen" class="menu-back" data-preferences-dialog @pointerdown.self="preferencesOpen = false">
      <div class="prefs-dialog open-as" role="dialog" aria-label="Editor preferences" @pointerdown.stop>
        <p class="benchgen-title">Editor Preferences</p>
        <p class="hint">Grid &amp; Snapping</p>
        <label class="check">
          <input
            data-prefs-grid-visible
            type="checkbox"
            :checked="prefs.gridVisible"
            @change="commitPrefsFlag('gridVisible', $event)"
          />
          Show grid
        </label>
        <label class="benchgen-field">
          Grid spacing
          <input
            data-prefs-grid-spacing
            type="number"
            min="5"
            max="200"
            step="1"
            :value="prefs.gridSpacing"
            @change="commitSpacingField('gridSpacing', $event)"
          />
        </label>
        <div class="prefs-presets" role="group" aria-label="Grid spacing presets">
          <button
            v-for="preset in SPACING_PRESETS"
            :key="`grid-${preset}`"
            type="button"
            class="prefs-preset"
            :class="{ on: prefs.gridSpacing === preset }"
            :data-prefs-grid-preset="preset"
            @click="patchPrefs({ gridSpacing: preset })"
          >
            {{ preset }}
          </button>
        </div>
        <label class="check">
          <input
            data-prefs-snap-enabled
            type="checkbox"
            :checked="prefs.snapEnabled"
            @change="commitPrefsFlag('snapEnabled', $event)"
          />
          Snap to grid
        </label>
        <label class="benchgen-field">
          Snap spacing
          <input
            data-prefs-snap-spacing
            type="number"
            min="5"
            max="200"
            step="1"
            :value="prefs.snapSpacing"
            @change="commitSpacingField('snapSpacing', $event)"
          />
        </label>
        <div class="prefs-presets" role="group" aria-label="Snap spacing presets">
          <button
            v-for="preset in SPACING_PRESETS"
            :key="`snap-${preset}`"
            type="button"
            class="prefs-preset"
            :class="{ on: prefs.snapSpacing === preset }"
            :data-prefs-snap-preset="preset"
            @click="patchPrefs({ snapSpacing: preset })"
          >
            {{ preset }}
          </button>
        </div>
        <p class="hint" data-prefs-summary>Grid: {{ prefs.gridSpacing }} · Snap: {{ prefs.snapSpacing }}</p>
        <div class="benchgen-actions">
          <button type="button" data-prefs-reset @click="resetPrefsToDefaults">Reset to defaults</button>
          <button type="button" data-prefs-close @click="preferencesOpen = false">Close</button>
        </div>
      </div>
    </div>
    <div v-if="librarySaveOpen" class="menu-back" data-library-save-dialog @pointerdown.self="cancelLibrarySaveDialog">
      <div class="open-as prefs-dialog" role="dialog" aria-label="Save block as library symbol" @pointerdown.stop>
        <h3>Save block as library symbol</h3>
        <div v-if="librarySavePreviewSymbol" class="library-save-preview" data-library-save-preview>
          <svg
            :viewBox="`0 0 ${librarySavePreviewSymbol.width} ${librarySavePreviewSymbol.height}`"
            width="160"
            height="96"
          >
            <SymbolFace
              :width="librarySavePreviewSymbol.width"
              :height="librarySavePreviewSymbol.height"
              :shapes="librarySavePreviewSymbol.shapes"
              :labels="librarySavePreviewSymbol.labels"
              :pins="librarySavePreviewPins"
              :flush-body="librarySavePreviewFace?.flushBody === true"
              :body-fill="librarySavePreviewFace?.bodyFill"
              :body-stroke="librarySavePreviewFace?.bodyStroke"
              :show-port-names="librarySavePreviewFace?.showPortNames !== false"
            />
          </svg>
          <p v-if="librarySavePreviewFace?.caption" class="hint">{{ librarySavePreviewFace.caption }}</p>
        </div>
        <label>
          Symbol name
          <input v-model="librarySaveName" data-library-save-name type="text" autocomplete="off" />
        </label>
        <p class="hint">Library: My Library</p>
        <label>
          Category
          <select v-model="librarySaveCategoryId" data-library-save-category>
            <option v-for="category in userLibrary.categories" :key="category.id" :value="category.id">
              {{ category.name }}
            </option>
            <option value="__new__">New category…</option>
          </select>
        </label>
        <label v-if="librarySaveCategoryId === '__new__'">
          New category name
          <input v-model="librarySaveNewCategoryName" data-library-save-new-category type="text" autocomplete="off" />
        </label>
        <label>
          Port policy
          <select v-model="librarySavePortPolicy" data-library-save-port-policy>
            <option value="instance">Instance-owned ports</option>
            <option value="shared">Shared symbol ports</option>
          </select>
        </label>
        <div class="stack-actions">
          <button type="button" data-library-save-cancel @click="cancelLibrarySaveDialog">Cancel</button>
          <button type="button" data-library-save-confirm :disabled="!librarySaveName.trim()" @click="confirmSaveBlockAsLibrarySymbol">
            Save symbol
          </button>
        </div>
      </div>
    </div>
    <div v-if="benchGenOpen" class="menu-back" data-benchgen-dialog @pointerdown.self="dismissSyntheticBenchDialog">
      <div class="benchgen-dialog open-as" role="dialog" aria-label="Generate benchmark diagram" @pointerdown.stop>
        <p class="benchgen-title">Σ Generate benchmark diagram</p>
        <label class="benchgen-field">
          Topology
          <select v-model="benchGenTopology" data-benchgen-topology>
            <option value="A">A — Regular</option>
            <option value="B">B — High Connectivity</option>
            <option value="C">C — HDL-derived</option>
          </select>
        </label>
        <label class="benchgen-field">
          Number of blocks
          <select v-model.number="benchGenBlocks" data-benchgen-blocks>
            <option v-for="size in BENCHGEN_SIZES" :key="size" :value="size">{{ size }}</option>
          </select>
        </label>
        <label class="benchgen-field">
          Random seed
          <input v-model.number="benchGenSeed" type="number" min="0" step="1" data-benchgen-seed />
        </label>
        <label class="benchgen-field">
          Symbol geometry
          <select v-model="benchGenGeometry" data-benchgen-geometry>
            <option value="simple">Simple</option>
            <option value="complex">Complex</option>
          </select>
        </label>
        <label class="benchgen-field">
          Wiring
          <select v-model="benchGenWiring" data-benchgen-wiring>
            <option value="stubs">Stubs + name labels (HDL-like)</option>
            <option value="routed">Full routed corridors (stress)</option>
          </select>
        </label>
        <p class="hint" data-benchgen-estimate>
          Blocks {{ benchGenEstimate.blocks }} · ~{{ benchGenEstimate.segments }}
          {{ benchGenWiring === 'stubs' ? 'stubs' : 'segments' }} · ~{{ benchGenEstimate.nets }} nets · ~{{ benchGenEstimate.ports }} ports
          <template v-if="benchGenWiring === 'stubs'"> · no long wires</template>
        </p>
        <div class="benchgen-actions">
          <button type="button" data-benchgen-reset @click="resetSyntheticBenchForm">Reset defaults</button>
          <button type="button" data-benchgen-cancel @click="dismissSyntheticBenchDialog">Cancel</button>
          <button type="button" class="benchgen-generate" data-benchgen-generate @click="generateSyntheticBench">Generate</button>
        </div>
      </div>
    </div>
  </div>
</template>
