import { ref } from 'vue'
import type { MatchPair } from '~/types/quiz'

export interface PairConnection {
  from: number
  to: number
}

export interface SelectedItem {
  id: number
  side: 'left' | 'right'
}

export function useQuizMatch(pairs: MatchPair[] | undefined = []) {
  // State
  const leftItems = ref<MatchPair[]>([])
  const rightItems = ref<MatchPair[]>([])
  const connections = ref<PairConnection[]>([])
  const correctPairs = ref<Set<number>>(new Set())
  const selectedItem = ref<SelectedItem | null>(null)

  // Helper function to extract a consistent content key for matching
  function getContentKey(pair: MatchPair): string {
    // First try to use figure text from term or definition
    if (typeof pair.term === 'object' && pair.term.figure) {
      return pair.term.figure;
    }
    if (typeof pair.definition === 'object' && pair.definition.figure) {
      return pair.definition.figure;
    }

    // If no figure, try to use text content
    if (typeof pair.term === 'string') {
      return pair.term;
    }
    if (typeof pair.definition === 'string') {
      return pair.definition;
    }

    // Fallback to stringified object
    return JSON.stringify(pair);
  }

  // Initialize items with shuffled pairs
  function initializeItems() {
    if (!pairs) {
      return;
    }

    // Create a map of content to match values
    const matchMap = new Map<string, string>();

    // First pass: identify unique content and assign match values
    pairs.forEach((pair, index) => {
      // Use the helper function to get content key
      const contentKey = getContentKey(pair);

      if (!matchMap.has(contentKey)) {
        matchMap.set(contentKey, `match_${matchMap.size + 1}`);
      }
    });

    // Add IDs and assign match values based on content
    const pairsWithIds = pairs.map((pair, index) => {
      const contentKey = getContentKey(pair);

      return {
        ...pair,
        id: pair.id ?? index + 1,
        match: matchMap.get(contentKey) || `match_${index + 1}` // Use content-based match
      };
    });



    leftItems.value = [...pairsWithIds].sort(() => Math.random() - 0.5);
    rightItems.value = [...pairsWithIds].sort(() => Math.random() - 0.5);


  }

  // Add setItems function
  function setItems(left: MatchPair[], right: MatchPair[]) {


    // Create a map of content to match values
    const matchMap = new Map<string, string>();

    // First pass: identify unique content and assign match values
    [...left, ...right].forEach((pair, index) => {
      // Use the helper function to get content key
      const contentKey = getContentKey(pair);

      if (!matchMap.has(contentKey)) {
        matchMap.set(contentKey, `match_${matchMap.size + 1}`);
      }
    });



    // Add IDs and assign match values based on content
    const leftWithIds = left.map((pair, index) => {
      const contentKey = getContentKey(pair);

      return {
        ...pair,
        id: pair.id ?? index + 1,
        match: matchMap.get(contentKey) || `match_${index + 1}` // Use content-based match
      };
    });

    const rightWithIds = right.map((pair, index) => {
      const contentKey = getContentKey(pair);

      return {
        ...pair,
        id: pair.id ?? index + 1,
        match: matchMap.get(contentKey) || `match_${index + 1}` // Use content-based match
      };
    });

    leftItems.value = leftWithIds;
    rightItems.value = rightWithIds;

  }

  // Check if a pair is correct
  function checkPairCorrect(fromId: number, toId: number): boolean {
    const leftItem = leftItems.value.find(p => p.id === fromId)
    const rightItem = rightItems.value.find(p => p.id === toId)

    if (!leftItem || !rightItem) {
      return false
    }

    const isCorrect = leftItem.match === rightItem.match

    return isCorrect
  }

  // Handle item selection and connection
  function handleItemClick(id: number, side: 'left' | 'right') {
    // Validate the clicked item exists
    const clickedItem = side === 'left'
      ? leftItems.value.find(i => i.id === id)
      : rightItems.value.find(i => i.id === id)

    if (!clickedItem) {
      console.error('Invalid item clicked:', { side, id })
      return
    }

    // If no item is selected
    if (!selectedItem.value) {
      // Check if the clicked item is already connected
      const isConnected = connections.value.some(conn =>
        (side === 'left' && conn.from === id) ||
        (side === 'right' && conn.to === id)
      )

      // If it's already connected, remove the connection
      if (isConnected) {
        const removedConn = connections.value.find(conn =>
          side === 'left' ? conn.from === id : conn.to === id
        )

        connections.value = connections.value.filter(conn =>
          !(side === 'left' ? conn.from === id : conn.to === id)
        )
      } else {
        // Otherwise, select the item
        selectedItem.value = { id, side }
      }
      return
    }

    // If an item is already selected
    if (selectedItem.value.side === side) {
      // If clicking the same item, deselect it
      if (selectedItem.value.id === id) {
        selectedItem.value = null
      } else {
        // If clicking a different item on the same side, switch selection
        selectedItem.value = { id, side }
      }
    } else {
      // Get the items being connected
      const leftId = side === 'left' ? id : selectedItem.value.id
      const rightId = side === 'right' ? id : selectedItem.value.id

      // Get the actual items
      const leftItem = leftItems.value.find(p => p.id === leftId)
      const rightItem = rightItems.value.find(p => p.id === rightId)

      if (!leftItem || !rightItem) {
        console.error('Invalid connection attempt:', { leftId, rightId })
        return
      }

      // Remove only connections that involve the left or right item being connected
      const existingConnections = connections.value.filter(conn =>
        conn.from === leftId || conn.to === rightId
      )

      if (existingConnections.length > 0) {
        connections.value = connections.value.filter(conn =>
          !(conn.from === leftId || conn.to === rightId)
        )
      }

      // Create new connection
      connections.value.push({ from: leftId, to: rightId })
      selectedItem.value = null

    }
  }

  // Check all pairs
  function checkAllPairs() {
    const result = connections.value.map(conn => {
      const leftItem = leftItems.value.find(p => p.id === conn.from)
      const rightItem = rightItems.value.find(p => p.id === conn.to)

      if (!leftItem || !rightItem) {
        return { connection: conn, isCorrect: false }
      }
      const isCorrect = leftItem.match === rightItem.match
      return {
        connection: conn,
        isCorrect
      }
    })

    const isAllCorrect = result.every(r => r.isCorrect) &&
      result.length === pairs?.length


    return {
      connections: connections.value,
      isCorrect: isAllCorrect
    }
  }

  // Reset the quiz
  function reset() {
    connections.value = []
    correctPairs.value = new Set()
    selectedItem.value = null
    initializeItems()
  }

  // Restore existing connections
  function restoreConnections(savedConnections: PairConnection[]) {
    connections.value = savedConnections
  }

  return {
    leftItems,
    rightItems,
    connections,
    correctPairs,
    selectedItem,
    initializeItems,
    handleItemClick,
    checkPairCorrect,
    checkAllPairs,
    reset,
    restoreConnections,
    setItems
  }
} 