import type { UserAnswer } from "~/types/quiz";

export interface QuizStorageData {
  highScore: number;
  attempts: number;
  progress: UserAnswer[] | null;
}

export function useQuizStorage(quizId: string | null) {
  const isEnabled = computed(() => !!quizId && import.meta.client);
  const storageKey = computed(() => (quizId ? `ginko-quiz_${quizId}` : null));

  function getKey(suffix: string): string | null {
    return storageKey.value ? `${storageKey.value}_${suffix}` : null;
  }

  function loadHighScore(): number {
    if (!isEnabled.value) return 0;

    try {
      const key = getKey("highscore");
      if (!key) return 0;

      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed >= 0) {
          return parsed;
        }
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.error("Error loading high score:", error);
    }
    return 0;
  }

  function saveHighScore(score: number, maxScore: number): boolean {
    if (!isEnabled.value) return false;

    try {
      const key = getKey("highscore");
      if (!key) return false;

      const currentHighScore = loadHighScore();
      if (score > currentHighScore) {
        localStorage.setItem(key, score.toString());
        return true;
      }
    } catch (error) {
      console.error("Error saving high score:", error);
    }
    return false;
  }

  function loadAttempts(): number {
    if (!isEnabled.value) return 0;

    try {
      const key = getKey("attempts");
      if (!key) return 0;

      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed >= 0) {
          return parsed;
        }
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.error("Error loading attempts:", error);
    }
    return 0;
  }

  function incrementAttempts(): number {
    if (!isEnabled.value) return 0;

    try {
      const key = getKey("attempts");
      if (!key) return 0;

      const current = loadAttempts();
      const newAttempts = current + 1;
      localStorage.setItem(key, newAttempts.toString());
      return newAttempts;
    } catch (error) {
      console.error("Error incrementing attempts:", error);
    }
    return 0;
  }

  function loadProgress(questionCount: number): UserAnswer[] | null {
    if (!isEnabled.value) return null;

    try {
      const key = getKey("progress");
      if (!key) return null;

      const stored = localStorage.getItem(key);
      if (!stored) return null;

      const parsed = JSON.parse(stored);

      // Validate structure
      if (!Array.isArray(parsed) || parsed.length !== questionCount) {
        localStorage.removeItem(key);
        return null;
      }

      const isValid = parsed.every(
        (item: unknown, idx: number) =>
          item &&
          typeof item === "object" &&
          "questionId" in item &&
          "answer" in item &&
          (item as UserAnswer).questionId === idx
      );

      if (!isValid) {
        localStorage.removeItem(key);
        return null;
      }

      return parsed as UserAnswer[];
    } catch (error) {
      console.error("Error loading progress:", error);
      try {
        const key = getKey("progress");
        if (key) localStorage.removeItem(key);
      } catch {}
    }
    return null;
  }

  function saveProgress(answers: UserAnswer[]): void {
    if (!isEnabled.value) return;

    try {
      const key = getKey("progress");
      if (!key) return;

      localStorage.setItem(key, JSON.stringify(answers));
    } catch (error) {
      console.error("Error saving progress:", error);
    }
  }

  function clearProgress(): void {
    if (!isEnabled.value) return;

    try {
      const key = getKey("progress");
      if (key) localStorage.removeItem(key);
    } catch (error) {
      console.error("Error clearing progress:", error);
    }
  }

  function resetAll(): void {
    if (!isEnabled.value) return;

    try {
      const highscoreKey = getKey("highscore");
      const attemptsKey = getKey("attempts");
      const progressKey = getKey("progress");

      if (highscoreKey) localStorage.removeItem(highscoreKey);
      if (attemptsKey) localStorage.removeItem(attemptsKey);
      if (progressKey) localStorage.removeItem(progressKey);
    } catch (error) {
      console.error("Error resetting storage:", error);
    }
  }

  function loadAll(questionCount: number): QuizStorageData {
    return {
      highScore: loadHighScore(),
      attempts: loadAttempts(),
      progress: loadProgress(questionCount),
    };
  }

  return {
    isEnabled,
    loadHighScore,
    saveHighScore,
    loadAttempts,
    incrementAttempts,
    loadProgress,
    saveProgress,
    clearProgress,
    resetAll,
    loadAll,
  };
}








