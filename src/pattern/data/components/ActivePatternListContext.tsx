import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  IModifierGroup,
  IPattern,
  IPatternList,
} from "@/src/pattern/types/IPatternList";
import { IPatternLevel, resolveLevels } from "@/src/pattern/types/PatternLevel";
import {
  collectOrphanedPatternKeys,
  getActiveList,
  hasPatternLists,
  loadPatterns,
  savePatternList,
  savePatterns,
  setActiveListId,
} from "@/src/pattern/data/PatternListStorage";
import { syncPublishedList } from "@/src/firebase/FirebaseListService";
import { useSharedList } from "@/src/pattern/data/hooks/useSharedList";
import { useHandedOver } from "@/src/pattern/handover/useHandedOver";
import { runMigrations } from "@/src/pattern/data/migrations";
import { useTranslation } from "react-i18next";
import AppDialog from "@/src/common/components/AppDialog";

interface ActivePatternListContextType {
  activeList: IPatternList | null;
  patterns: IPattern[];
  isLoading: boolean;
  setActiveList: (list: IPatternList | null) => Promise<void>;
  updatePatterns: (patterns: IPattern[]) => Promise<void>;
  updateActiveList: (
    list: IPatternList,
    patternsOverride?: IPattern[],
  ) => Promise<void>;
  refreshActiveList: () => Promise<void>;
  hasLists: boolean;
}

const ActivePatternListContext = createContext<
  ActivePatternListContextType | undefined
>(undefined);

export const useActivePatternList = () => {
  const context = useContext(ActivePatternListContext);
  if (!context) {
    throw new Error(
      "useActivePatternList must be used within ActivePatternListProvider",
    );
  }
  return context;
};

/**
 * The active list's levels, easiest first, named (`resolveLevels`): what every chip, header and
 * caption of a level shows. The built-in three without a list, and outside the provider, so a
 * presentational component can call it wherever it is rendered.
 */
export const useActiveListLevels = (): IPatternLevel[] => {
  const levels = useContext(ActivePatternListContext)?.activeList?.levels;
  const { t } = useTranslation();
  return useMemo(() => resolveLevels(levels, t), [levels, t]);
};

const NO_GROUPS: IModifierGroup[] = [];

/** The active list's modifier groups (#186, phase 3); none outside a provider. */
export const useActiveListGroups = (): IModifierGroup[] =>
  useContext(ActivePatternListContext)?.activeList?.modifierGroups ?? NO_GROUPS;

export const ActivePatternListProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [activeList, setActiveListState] = useState<IPatternList | null>(null);
  const [patterns, setPatternsState] = useState<IPattern[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLists, setHasLists] = useState(false);
  const { t } = useTranslation();

  // Load active list and patterns. Deliberately does not raise `isLoading`
  // itself: on mount the state already starts out loading, and the live
  // Firestore subscription reuses this to apply remote updates without
  // flashing the whole screen back into a loading state.
  const loadActiveListAndPatterns = useCallback(async () => {
    try {
      const hasAnyLists = await hasPatternLists();
      setHasLists(hasAnyLists);

      const list = await getActiveList();
      setActiveListState(list);

      if (list) {
        const loadedPatterns = await loadPatterns(list.id);
        setPatternsState(loadedPatterns);
      } else {
        setPatternsState([]);
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (_error) {
      setActiveListState(null);
      setPatternsState([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      // Migrations run *before* the first read, not alongside it: everything
      // below assumes data in the current shape, and `isLoading` already
      // starts true so the screen shows its loading state meanwhile. A failed
      // migration is logged and does not block startup — the read-time repairs
      // still cope, and the migration retries next launch.
      await runMigrations().catch(() => undefined);
      await loadActiveListAndPatterns();
      // Reclaim pattern keys left behind by deleted lists. Deliberately after
      // the load and unawaited: it must never delay or fail the first paint.
      collectOrphanedPatternKeys().catch(() => {});
    })();
  }, [loadActiveListAndPatterns]);

  const setActiveList = async (list: IPatternList | null) => {
    try {
      if (list) {
        // Load the new list's patterns before swapping either piece of state:
        // set one at a time, the old patterns render for a moment against the
        // new list's types, and their type boxes vanish before the new list appears.
        const [loadedPatterns] = await Promise.all([
          loadPatterns(list.id),
          setActiveListId(list.id),
        ]);
        setActiveListState(list);
        setPatternsState(loadedPatterns);
      } else {
        setActiveListState(null);
        setPatternsState([]);
      }
    } catch (error) {
      console.error("Error setting active list:", error);
    }
  };

  const updatePatterns = async (newPatterns: IPattern[]) => {
    if (!activeList) return;

    try {
      await savePatterns(activeList.id, newPatterns);
      setPatternsState(newPatterns);
    } catch (error) {
      console.error("Error updating patterns:", error);
    }
  };

  const updateActiveList = async (
    list: IPatternList,
    patternsOverride?: IPattern[],
  ) => {
    try {
      await savePatternList(list);
      setActiveListState(list);
      if (list.shareCode) {
        const syncPatterns = patternsOverride ?? patterns;
        syncPublishedList(list, syncPatterns).catch(() => {});
      }
    } catch (error) {
      console.error("Error updating active list:", error);
    }
  };

  const refreshActiveList = async () => {
    setIsLoading(true);
    await loadActiveListAndPatterns();
  };

  // Live subscription: when the active list has a shareCode, keep it in sync
  // with Firestore. Updates are persisted to AsyncStorage then the state is
  // refreshed, so the user always sees the publisher's latest version.
  const { detachedListName, detachedReason, clearDetachedName } = useSharedList(
    activeList?.shareCode,
    activeList?.id,
    loadActiveListAndPatterns,
    !!activeList?.membersOnly,
  );

  // The publisher's own list, handed over to someone else: it follows theirs from now on.
  const { handedOverName, clearHandedOver } = useHandedOver(
    activeList,
    loadActiveListAndPatterns,
  );

  const value: ActivePatternListContextType = {
    activeList,
    patterns,
    isLoading,
    setActiveList,
    updatePatterns,
    updateActiveList,
    refreshActiveList,
    hasLists,
  };

  return (
    <ActivePatternListContext.Provider value={value}>
      {children}
      <AppDialog
        visible={detachedListName !== null}
        title={t("listUnpublishedTitle")}
        message={
          detachedListName
            ? t(
                detachedReason === "noAccess"
                  ? "listNoAccessMessage"
                  : "listUnpublishedMessage",
                { name: detachedListName },
              )
            : ""
        }
        onClose={clearDetachedName}
      />
      <AppDialog
        visible={handedOverName !== null}
        title={t("listHandedOverTitle")}
        message={t("listHandedOverMessage", { name: handedOverName ?? "" })}
        onClose={clearHandedOver}
      />
    </ActivePatternListContext.Provider>
  );
};
