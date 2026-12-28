import { useEffect, useState } from "react";
import { generateVideoThumbnails } from "@/src/common/utils/YouTubeUtils";
import { IVideoReference } from "@/src/pattern/types/IPatternList";

/** A still of [ref] for a note's row, or undefined while there is none (or no video). */
export function useNoteThumbnail(
  ref: IVideoReference | undefined,
): string | undefined {
  const [uri, setUri] = useState<string>();
  const key = ref ? `${ref.type}:${ref.value}` : "";
  useEffect(() => {
    if (!ref) return;
    let cancelled = false;
    generateVideoThumbnails([ref]).then(([first]) => {
      if (!cancelled) setUri(first || undefined);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ref ? uri : undefined;
}
