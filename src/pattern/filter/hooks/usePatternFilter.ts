import { useMemo } from "react";
import { IPattern } from "@/src/pattern/types/IPatternList";
import { allTagsOf, textMatch } from "@/src/pattern/notes/notes";
import { PatternFilter } from "@/src/pattern/filter/components/PatternFilterBottomSheet";

/**
 * Apply a `PatternFilter` to a pattern array.
 *
 * Lives beside the filter it implements rather than under `list/`: the graph
 * screen filters too, and nothing in here was ever list-specific.
 */
export function usePatternFilter(patterns: IPattern[], filter: PatternFilter) {
  const filteredPatterns = useMemo(() => {
    return patterns.filter((pattern) => {
      // Name or text: the name, another name the figure is called, or a note's text.
      if (filter.name && !textMatch(pattern, filter.name)) {
        return false;
      }

      // Type filter - use typeId
      if (filter.types.length > 0) {
        if (!filter.types.includes(pattern.typeId)) {
          return false;
        }
      }

      // Level filter, by level id. A figure whose level the list does not have
      // matches no chip, as it shows no level.
      if (
        filter.levels.length > 0 &&
        (!pattern.level ||
          !filter.levels.some((level) => level === pattern.level))
      ) {
        return false;
      }

      // Counts filter
      if (filter.counts !== undefined && pattern.counts !== filter.counts) {
        return false;
      }

      // Tags filter - pattern must have ALL selected tags
      if (filter.tags.length > 0) {
        // A tag one of the figure's notes carries counts as the figure's.
        const tags = allTagsOf(pattern);
        const hasAllTags = filter.tags.every((tag) =>
          tags.some(
            (patternTag) => patternTag.toLowerCase() === tag.toLowerCase(),
          ),
        );
        if (!hasAllTags) {
          return false;
        }
      }

      return true;
    });
  }, [patterns, filter]);

  const activeFilters = useMemo(() => countActiveFilters(filter), [filter]);
  const hasActiveFilter = activeFilters > 0;

  return { filteredPatterns, hasActiveFilter, activeFilters };
}

/** How many of the filter's criteria are set: what the toolbar's _Filter_ chip counts. */
export function countActiveFilters(filter: PatternFilter): number {
  return [
    filter.name !== "",
    filter.types.length > 0,
    filter.levels.length > 0,
    filter.counts !== undefined,
    filter.tags.length > 0,
  ].filter(Boolean).length;
}
