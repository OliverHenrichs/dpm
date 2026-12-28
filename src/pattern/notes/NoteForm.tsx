import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import * as ImagePicker from "expo-image-picker";
import { Button, Chip } from "@/src/common/ui";
import { RevealTextInput } from "@/src/common/components/reveal";
import RevealScrollView from "@/src/common/components/RevealScrollView";
import {
  getCommonInput,
  getCommonLabel,
  getCommonRow,
} from "@/src/common/utils/CommonStyles";
import { generateVideoThumbnails } from "@/src/common/utils/YouTubeUtils";
import { persistPickedVideos } from "@/src/pattern/data/videoFiles";
import PatternVideos from "@/src/pattern/list/PatternVideos";
import PatternTags from "@/src/pattern/list/PatternTags";
import AddVideoModal from "@/src/pattern/list/AddVideoModal";
import { modifierPositionKey } from "@/src/pattern/list/modifierView";
import {
  IFigureNote,
  IModifier,
  IModifierGroup,
  INoteOption,
  IPattern,
  IVideoReference,
  ModifierPosition,
} from "@/src/pattern/types/IPatternList";
import { generateUUID, PatternType } from "@/src/pattern/types/PatternType";
import { cleanGroupNote } from "@/src/pattern/list/modifierGroups";
import { cleanNote, MAX_NOTE_TEXT, MAX_NOTE_VIDEOS } from "./notes";
import { useNoteVideoTools } from "./useNoteVideoTools";
import NoteLeadsInput from "./NoteLeadsInput";

/** Entry, During, Exit, in dancing order. */
export const POSITIONS: ModifierPosition[] = ["prefix", "amends", "postfix"];

/** What the note is on: a figure, or a modifier group (no position and no leads there). */
export type NoteSubject =
  | { kind: "figure"; pattern: IPattern }
  | { kind: "group"; group: IModifierGroup };

interface NoteFormProps {
  subject: NoteSubject;
  /** The list's figures, whose tags are offered and which the note can lead into. */
  patterns: IPattern[];
  patternTypes: PatternType[];
  modifiers: IModifier[];
  /** The note being edited; absent for a new one. */
  note?: IFigureNote;
  /** Resolves to whether the note was saved; a refusal keeps the form as it is. */
  onSave: (note: IFigureNote) => Promise<boolean>;
  onCancel: () => void;
}

/**
 * The note form (#186): videos, one text field, where in the figure, where it leads, and tags.
 * No name. Save needs a video or text and stays grey until there is one; a new note starts with
 * the figure's tags. A group's note has neither _Where in the figure_ nor _Leads into_.
 */
const NoteForm: React.FC<NoteFormProps> = ({
  subject,
  patterns,
  patternTypes,
  modifiers,
  note,
  onSave,
  onCancel,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const onFigure = subject.kind === "figure";
  const name = onFigure ? subject.pattern.name : subject.group.name;
  const clean = onFigure ? cleanNote : cleanGroupNote;
  const [draft, setDraft] = useState<IFigureNote>(() => {
    const tags = onFigure ? subject.pattern.tags : [];
    return (
      note ?? {
        id: generateUUID(),
        videoRefs: [],
        ...(tags.length > 0 && { tags: [...tags] }),
      }
    );
  });
  const { handlers, sheets } = useNoteVideoTools(draft, setDraft, name);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [addingVideo, setAddingVideo] = useState(false);
  const canSave = !!clean(draft);
  const full = draft.videoRefs.length >= MAX_NOTE_VIDEOS;

  // Keyed by the videos themselves, as in the figure form.
  const videoKey = draft.videoRefs
    .map((ref) => `${ref.type}:${ref.value}`)
    .join("\n");
  useEffect(() => {
    let cancelled = false;
    generateVideoThumbnails(draft.videoRefs).then((uris) => {
      if (!cancelled) setThumbnails(uris);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoKey]);

  const addVideos = (refs: IVideoReference[]) =>
    setDraft((prev) => ({
      ...prev,
      videoRefs: [...prev.videoRefs, ...refs].slice(0, MAX_NOTE_VIDEOS),
    }));

  const pickFromLibrary = async () => {
    if (full) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_NOTE_VIDEOS - draft.videoRefs.length,
    });
    if (result.canceled) return;
    const uris = await persistPickedVideos(result.assets.map((a) => a.uri));
    addVideos(uris.map((value) => ({ type: "local", value })));
  };

  const addUrl = (ref: IVideoReference) => addVideos([ref]);

  const setPosition = (position: ModifierPosition) =>
    setDraft(({ position: current, ...rest }) =>
      current === position ? rest : { ...rest, position },
    );

  const setLeads = (leadsInto: INoteOption[], carriesOn: boolean) =>
    setDraft(({ leadsInto: _l, carriesOn: _c, ...rest }) => ({
      ...rest,
      ...(leadsInto.length > 0 && { leadsInto }),
      ...(carriesOn && { carriesOn: true as const }),
    }));

  const save = async () => {
    const cleaned = clean(draft);
    if (cleaned) await onSave(cleaned);
  };

  return (
    <View style={styles.form}>
      <RevealScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>
          {t(note ? "noteEditTitle" : "noteAddTitle", { name })}
        </Text>
        <PatternVideos
          videoRefs={draft.videoRefs}
          thumbnails={thumbnails}
          onAddVideo={() => !full && setAddingVideo(true)}
          onRemoveVideo={(index) =>
            setDraft((prev) => ({
              ...prev,
              videoRefs: prev.videoRefs.filter((_, i) => i !== index),
            }))
          }
          full={full}
          {...handlers}
        />
        {sheets}
        <Text style={styles.label}>{t("noteText")}</Text>
        <RevealTextInput
          placeholder={t("noteTextPlaceholder")}
          accessibilityLabel={t("noteText")}
          value={draft.text ?? ""}
          onChangeText={(text) => setDraft((prev) => ({ ...prev, text }))}
          multiline
          maxLength={MAX_NOTE_TEXT}
          style={styles.textarea}
          placeholderTextColor={theme.colors.textMuted}
        />
        {onFigure && (
          <>
            <Text style={styles.label}>{t("notePosition")}</Text>
            <View style={styles.chips}>
              {POSITIONS.map((position) => (
                <Chip
                  key={position}
                  label={t(modifierPositionKey(position))}
                  selected={draft.position === position}
                  onPress={() => setPosition(position)}
                />
              ))}
            </View>
            <NoteLeadsInput
              options={draft.leadsInto ?? []}
              carriesOn={!!draft.carriesOn}
              onChange={setLeads}
              patterns={patterns}
              patternTypes={patternTypes}
              modifiers={modifiers}
            />
          </>
        )}
        <Text style={styles.label}>{t("tags")}</Text>
        <PatternTags
          tags={draft.tags ?? []}
          setTags={(tags) => setDraft((prev) => ({ ...prev, tags }))}
          allPatterns={patterns}
        />
        <AddVideoModal
          visible={addingVideo}
          onClose={() => setAddingVideo(false)}
          onPickFromLibrary={pickFromLibrary}
          onAddUrl={addUrl}
        />
      </RevealScrollView>
      <View style={styles.buttonRow}>
        <Button
          title={t("cancel")}
          variant="secondary"
          onPress={onCancel}
          style={styles.footerButton}
        />
        <Button
          title={t("noteSave")}
          onPress={save}
          disabled={!canSave}
          accessibilityHint={canSave ? undefined : t("noteNeedsContent")}
          style={styles.footerButton}
        />
      </View>
      {!canSave && <Text style={styles.hint}>{t("noteNeedsContent")}</Text>}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  form: { flexShrink: 1 },
  title: {
    ...theme.typography.title,
    color: theme.colors.text,
    marginBottom: theme.space.sm,
  },
  label: { ...getCommonLabel(theme), marginTop: theme.space.sm },
  textarea: {
    ...getCommonInput(theme),
    minHeight: 96,
    textAlignVertical: "top",
  },
  chips: { ...getCommonRow(), gap: theme.space.xs, flexWrap: "wrap" },
  buttonRow: {
    ...getCommonRow(),
    gap: theme.space.sm,
    marginTop: theme.space.sm,
  },
  footerButton: { flex: 1 },
  hint: {
    ...theme.typography.caption,
    color: theme.colors.textMuted,
    textAlign: "center",
    marginTop: theme.space.xs,
  },
}));

export default NoteForm;
