import { computed, ref } from "vue";

export interface QuizIdentity {
  firstName: string;
  lastName: string;
}

const STORAGE_KEY = "ginko-quiz-identity";
const identityState = ref<QuizIdentity | null>(null);
const isLoadedState = ref(false);
let isInitialized = false;
let hasStorageListener = false;

function parseIdentity(raw: string | null): QuizIdentity | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<QuizIdentity>;
    const firstName = parsed.firstName?.trim();
    const lastName = parsed.lastName?.trim();
    if (!firstName || !lastName) return null;
    return { firstName, lastName };
  } catch {
    return null;
  }
}

function loadIdentityFromStorage() {
  if (!import.meta.client) return;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = parseIdentity(raw);
    if (raw && !parsed) {
      localStorage.removeItem(STORAGE_KEY);
    }
    identityState.value = parsed;
  } catch (error) {
    console.error("Error loading quiz identity:", error);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (removeError) {
      console.error("Error removing invalid quiz identity:", removeError);
    }
    identityState.value = null;
  } finally {
    isLoadedState.value = true;
  }
}

function handleStorageSync(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return;
  identityState.value = parseIdentity(event.newValue);
}

function ensureInitialized() {
  if (!import.meta.client || isInitialized) return;

  isInitialized = true;
  loadIdentityFromStorage();

  if (!hasStorageListener) {
    window.addEventListener("storage", handleStorageSync);
    hasStorageListener = true;
  }
}

export function useQuizIdentity() {
  function loadIdentity() {
    ensureInitialized();
    loadIdentityFromStorage();
  }

  function saveIdentity(firstName: string, lastName: string): boolean {
    if (!import.meta.client) return false;

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();

    if (!cleanFirstName || !cleanLastName) {
      return false;
    }

    const nextIdentity: QuizIdentity = {
      firstName: cleanFirstName,
      lastName: cleanLastName,
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextIdentity));
      identityState.value = nextIdentity;
      return true;
    } catch (error) {
      console.error("Error saving quiz identity:", error);
      return false;
    }
  }

  function clearIdentity() {
    if (!import.meta.client) return;

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Error clearing quiz identity:", error);
    } finally {
      identityState.value = null;
    }
  }

  const hasIdentity = computed(() => {
    return !!identityState.value?.firstName && !!identityState.value?.lastName;
  });

  ensureInitialized();

  return {
    identity: identityState,
    hasIdentity,
    isLoaded: isLoadedState,
    saveIdentity,
    clearIdentity,
    loadIdentity,
  };
}
