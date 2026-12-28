import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  IFigureNote,
  IVideoReference,
  IVideoTranscript,
} from "@/src/pattern/types/IPatternList";
import { useActivePatternList } from "@/src/pattern/data/components/ActivePatternListContext";
import AnonymizeModal, {
  AnonymizeTarget,
} from "@/src/anonymize/components/AnonymizeModal";
import VideoReviewModal, {
  ReviewSource,
} from "@/src/anonymize/components/VideoReviewModal";
import DraftJobLines from "@/src/anonymize/components/DraftJobLines";
import { useAnonymizeJobs } from "@/src/anonymize/jobs/AnonymizeJobsContext";
import { jobStore } from "@/src/anonymize/jobs/jobStore";
import { applyRefReplacements } from "@/src/anonymize/jobs/replaceVideo";
import { canShortenVideos } from "@/src/anonymize/shortenVideo";
import TranscriptSheet, {
  TranscriptTarget,
} from "@/src/transcribe/components/TranscriptSheet";
import { useStartTranscription } from "@/src/transcribe/hooks/useStartTranscription";
import { rememberTranscriptEdit } from "@/src/transcribe/data/CorrectionStorage";
import { appendToDescription } from "@/src/transcribe/excerpt";
import PutOnlineSheet, {
  PutOnlineTarget,
} from "@/src/videoLinks/components/PutOnlineSheet";
import { Suggestion } from "@/src/suggest/suggestPrompt";

/** What `PatternVideos` takes to offer the tools on a video, by its place in the note. */
export interface NoteVideoHandlers {
  onEditVideoAt?: (index: number) => void;
  onPutOnlineAt?: (index: number) => void;
  onOpenTranscript: (index: number) => void;
}

/**
 * The figure form's video tools for a note's videos (#186): _Edit video_ (Shorten, Anonymize,
 * Speech in `AnonymizeModal`), the transcript (`TranscriptSheet`, corrected and transcribed
 * again), _Put online_, and the lines of the jobs on them with their review. The jobs are the
 * figures' (`src/anonymize/`): they find a video by URI wherever the list holds it, a note's
 * included (`replaceVideoInPattern`), and the open form takes a finished one through
 * `applyRefReplacements`. Text from a transcript or a suggestion goes after the note's text; a
 * corrected line stays in the draft until Save. Editing is Android only (`canShortenVideos`).
 */
export function useNoteVideoTools(
  draft: IFigureNote,
  setDraft: React.Dispatch<React.SetStateAction<IFigureNote>>,
  figureName: string,
): { handlers: NoteVideoHandlers; sheets: React.ReactNode } {
  const { t } = useTranslation();
  const { activeList } = useActivePatternList();
  const { jobs } = useAnonymizeJobs();
  const startTranscription = useStartTranscription();
  const [anonymizeTarget, setAnonymizeTarget] =
    useState<AnonymizeTarget | null>(null);
  const [transcriptTarget, setTranscriptTarget] =
    useState<TranscriptTarget | null>(null);
  const [putOnlineTarget, setPutOnlineTarget] =
    useState<PutOnlineTarget | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);

  // A job that finishes while the form is open replaced the video in the stored note, not in
  // this draft; swap it here too, so saving does not put the original back.
  useEffect(
    () =>
      jobStore.subscribe(() =>
        setDraft((prev) => {
          const videoRefs = applyRefReplacements(prev.videoRefs);
          return videoRefs === prev.videoRefs ? prev : { ...prev, videoRefs };
        }),
      ),
    [setDraft],
  );

  const writable = !!activeList && !activeList.readonly;
  const canEditVideos = writable && canShortenVideos();
  const label = t("noteOnFigure", { name: figureName });
  const uris = new Set(draft.videoRefs.map((v) => v.value));
  const draftJobs = jobs.filter(
    (j) => uris.has(j.sourceUri) && j.status !== "done",
  );
  const reviewing =
    draftJobs.find((j) => j.id === reviewId && j.status === "review") ?? null;

  const appendText = (append: (text: string) => string) =>
    setDraft((d) => {
      const text = append(d.text ?? "");
      return text ? { ...d, text } : d;
    });
  // A note has no name: a suggestion's description joins the text.
  const applySuggestion = (suggestion: Suggestion) =>
    appendText((text) => appendToDescription(text, suggestion.description));
  const reviewSource: ReviewSource | undefined = reviewing
    ? {
        ref: draft.videoRefs.find((v) => v.value === reviewing.sourceUri),
        groupSize: draft.videoRefs.length,
        onDescriptionChange: appendText,
        onApplySuggestion: applySuggestion,
      }
    : undefined;

  const at = (index: number): IVideoReference | undefined =>
    draft.videoRefs[index];
  const openEditor = (index: number) => {
    const ref = at(index);
    if (!activeList || ref?.type !== "local") return;
    setAnonymizeTarget({
      listId: activeList.id,
      patternName: label,
      sourceUri: ref.value,
      ...(ref.generated && { generated: ref.generated }),
      ...(ref.transcript && { transcript: ref.transcript }),
    });
  };
  const openTranscript = (index: number) => {
    const ref = at(index);
    if (!ref?.transcript) return;
    setAnonymizeTarget(null);
    setTranscriptTarget({
      listId: activeList?.id,
      patternName: label,
      sourceUri: ref.value,
      transcript: ref.transcript,
      hasSound: !ref.generated,
    });
  };
  const openPutOnline = (index: number) => {
    const ref = at(index);
    if (!activeList || ref?.type !== "local") return;
    setPutOnlineTarget({
      listId: activeList.id,
      sourceUri: ref.value,
      patternName: label,
    });
  };
  // The link has replaced the video: nothing left to put online.
  const putOnlineOpen =
    putOnlineTarget && uris.has(putOnlineTarget.sourceUri)
      ? putOnlineTarget
      : null;

  // A line corrected by hand: kept in the draft until Save, and its fix learned for the list.
  const correctTranscript = (uri: string, transcript: IVideoTranscript) => {
    const before = draft.videoRefs.find((v) => v.value === uri)?.transcript;
    if (activeList && before) {
      rememberTranscriptEdit(activeList.id, before, transcript).catch((e) =>
        console.error("Error remembering transcript corrections:", e),
      );
    }
    setDraft((d) => ({
      ...d,
      videoRefs: d.videoRefs.map((v) =>
        v.value === uri ? { ...v, transcript } : v,
      ),
    }));
    setAnonymizeTarget((prev) =>
      prev?.sourceUri === uri ? { ...prev, transcript } : prev,
    );
    setTranscriptTarget((prev) =>
      prev?.sourceUri === uri ? { ...prev, transcript } : prev,
    );
  };

  const handlers: NoteVideoHandlers = {
    onEditVideoAt: canEditVideos ? openEditor : undefined,
    onPutOnlineAt: writable ? openPutOnline : undefined,
    onOpenTranscript: openTranscript,
  };

  const sheets = (
    <>
      <DraftJobLines jobs={draftJobs} onReview={setReviewId} />
      <VideoReviewModal
        job={reviewing}
        onClose={() => setReviewId(null)}
        source={reviewSource}
      />
      <AnonymizeModal
        target={anonymizeTarget}
        onClose={() => setAnonymizeTarget(null)}
        onTranscriptChange={
          writable && anonymizeTarget
            ? (transcript) =>
                correctTranscript(anonymizeTarget.sourceUri, transcript)
            : undefined
        }
      />
      <TranscriptSheet
        target={transcriptTarget}
        onClose={() => setTranscriptTarget(null)}
        onDescriptionChange={appendText}
        onApplySuggestion={applySuggestion}
        onTranscriptChange={
          writable && transcriptTarget
            ? (transcript) =>
                correctTranscript(transcriptTarget.sourceUri, transcript)
            : undefined
        }
        onRetranscribe={
          canEditVideos && transcriptTarget && activeList
            ? (language) =>
                startTranscription(
                  { ...transcriptTarget, listId: activeList.id },
                  language,
                )
            : undefined
        }
      />
      <PutOnlineSheet
        target={putOnlineOpen}
        onClose={() => setPutOnlineTarget(null)}
      />
    </>
  );
  return { handlers, sheets };
}
