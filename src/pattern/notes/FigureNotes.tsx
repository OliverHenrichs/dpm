import React, { useState } from "react";
import { Image, Modal, Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { Button, Icon, Tappable } from "@/src/common/ui";
import ModalOverlay from "@/src/common/components/ModalOverlay";
import AppDialog from "@/src/common/components/AppDialog";
import VideoCarousel from "@/src/common/components/VideoCarousel";
import RevealScrollView from "@/src/common/components/RevealScrollView";
import {
  getCommonFormSheet,
  getCommonLabel,
  getCommonRow,
  getCommonTagItem,
  getCommonTagText,
} from "@/src/common/utils/CommonStyles";
import { PatternFormModal } from "@/src/pattern/list/EditPatternModal";
import EditPatternForm from "@/src/pattern/list/EditPatternForm";
import { usePatternCrud } from "@/src/pattern/list/hooks/usePatternCrud";
import { modifierPositionKey } from "@/src/pattern/list/modifierView";
import { IFigureNote, IPattern } from "@/src/pattern/types/IPatternList";
import { useNoteThumbnail } from "./useNoteThumbnail";
import NoteForm from "./NoteForm";
import NoteToModifier from "./NoteToModifier";
import { figureFromNote, NoteModifierTarget } from "./convertNote";
import { MAX_NOTES } from "./notes";

interface FigureNotesProps {
  pattern: IPattern;
}

/**
 * A figure's _Notes_ in its details (#186): a hint and _Add a note_ while it has none, else the
 * notes newest first. Tapping one opens it; on a list the user may edit, it can be edited and
 * deleted there. Mutations go through `usePatternCrud`.
 */
const FigureNotes: React.FC<FigureNotesProps> = ({ pattern }) => {
  const { t } = useTranslation();
  const {
    activeList,
    patterns,
    patternTypes,
    modifiers,
    isReadonly,
    saveNote,
    deleteNote,
    noteToModifier,
    noteToFigure,
    addPatternType,
  } = usePatternCrud();
  // Editing needs a list to save to; a read-only list only shows them.
  const editable = !!activeList && !isReadonly;
  const notes = pattern.notes ?? [];
  const [openId, setOpenId] = useState<string | null>(null);
  // The form: a new note (null) or the one being edited.
  const [editing, setEditing] = useState<IFigureNote | null | undefined>(
    undefined,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  // _Make it a modifier_ / _Make it a figure_ on a note, opened from its view.
  const [converting, setConverting] = useState<{
    to: "modifier" | "figure";
    note: IFigureNote;
  } | null>(null);
  const open = notes.find((note) => note.id === openId);

  if (notes.length === 0 && !editable) return null;

  const handleSave = async (note: IFigureNote) => {
    const saved = await saveNote(pattern.id, note);
    if (saved) setEditing(undefined);
    return saved;
  };

  const convert = (to: "modifier" | "figure") => {
    if (open) setConverting({ to, note: open });
    setOpenId(null);
  };

  const handleToModifier = async (target: NoteModifierTarget) => {
    if (!converting) return false;
    const done = await noteToModifier(pattern.id, converting.note.id, target);
    if (done) setConverting(null);
    return done;
  };

  return (
    <View style={styles.section} testID="figure-notes">
      <View style={styles.header}>
        <Text style={styles.label}>
          {notes.length > 0
            ? t("notesCount", { count: notes.length })
            : t("notes")}
        </Text>
        {editable && notes.length > 0 && notes.length < MAX_NOTES && (
          <Tappable
            onPress={() => setEditing(null)}
            accessibilityRole="button"
            accessibilityLabel={t("noteAdd")}
            hitSlop={8}
          >
            <Text style={styles.link}>{t("noteAddShort")}</Text>
          </Tappable>
        )}
      </View>
      {notes.length === 0 ? (
        <>
          <Text style={styles.hint}>{t("notesEmptyHint")}</Text>
          <Button
            title={t("noteAdd")}
            icon="plus"
            variant="outline"
            size="sm"
            onPress={() => setEditing(null)}
            style={styles.addButton}
          />
        </>
      ) : (
        [...notes]
          .reverse()
          .map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              onPress={() => setOpenId(note.id)}
            />
          ))
      )}

      <Modal
        visible={!!open}
        animationType="slide"
        transparent
        onRequestClose={() => setOpenId(null)}
      >
        <ModalOverlay padding="none">
          <View style={styles.sheet}>
            {open && (
              <RevealScrollView>
                <Text style={styles.sheetTitle}>
                  {t("noteOnFigure", { name: pattern.name })}
                </Text>
                {open.videoRefs.length > 0 && (
                  <VideoCarousel videoRefs={open.videoRefs} />
                )}
                {!!open.text && <Text style={styles.text}>{open.text}</Text>}
                <NoteMeta note={open} />
              </RevealScrollView>
            )}
            {editable && (
              <View style={styles.buttonRow}>
                <Button
                  title={t("noteToModifier")}
                  variant="outline"
                  size="sm"
                  onPress={() => convert("modifier")}
                  style={styles.footerButton}
                />
                <Button
                  title={t("noteToFigure")}
                  variant="outline"
                  size="sm"
                  onPress={() => convert("figure")}
                  style={styles.footerButton}
                />
              </View>
            )}
            <View style={styles.buttonRow}>
              {editable && (
                <Button
                  title={t("delete")}
                  variant="dangerOutline"
                  onPress={() => setConfirmDelete(true)}
                  style={styles.footerButton}
                />
              )}
              {editable && (
                <Button
                  title={t("edit")}
                  variant="secondary"
                  onPress={() => {
                    setEditing(open ?? null);
                    setOpenId(null);
                  }}
                  style={styles.footerButton}
                />
              )}
              <Button
                title={t("close")}
                onPress={() => setOpenId(null)}
                style={styles.footerButton}
              />
            </View>
          </View>
        </ModalOverlay>
        <AppDialog
          visible={confirmDelete}
          title={t("noteDeleteTitle")}
          message={t("noteDeleteMessage")}
          closeLabel={t("cancel")}
          onClose={() => setConfirmDelete(false)}
          confirmLabel={t("delete")}
          confirmDestructive
          onConfirm={async () => {
            setConfirmDelete(false);
            if (open) await deleteNote(pattern.id, open.id);
            setOpenId(null);
          }}
        />
      </Modal>

      <PatternFormModal
        visible={editing !== undefined}
        onRequestClose={() => setEditing(undefined)}
      >
        {editing !== undefined && (
          <NoteForm
            // A new form for each note, so the draft re-seeds.
            key={editing?.id ?? "new"}
            pattern={pattern}
            patterns={patterns}
            note={editing ?? undefined}
            onSave={handleSave}
            onCancel={() => setEditing(undefined)}
          />
        )}
      </PatternFormModal>

      <PatternFormModal
        visible={converting?.to === "modifier"}
        onRequestClose={() => setConverting(null)}
      >
        {converting?.to === "modifier" && (
          <NoteToModifier
            pattern={pattern}
            note={converting.note}
            modifiers={modifiers}
            onConfirm={handleToModifier}
            onCancel={() => setConverting(null)}
          />
        )}
      </PatternFormModal>

      <PatternFormModal
        visible={converting?.to === "figure"}
        onRequestClose={() => setConverting(null)}
      >
        {converting?.to === "figure" && (
          <EditPatternForm
            patterns={patterns}
            patternTypes={patternTypes}
            modifiers={modifiers}
            initialPattern={figureFromNote(
              pattern,
              converting.note,
              patternTypes[0]?.id ?? "",
            )}
            title={t("noteToFigure")}
            onAddType={addPatternType}
            onAccepted={async (figure) => {
              // The note goes only with the new figure's save; cancelling keeps it.
              const done = await noteToFigure(
                pattern.id,
                converting.note.id,
                figure,
              );
              if (done) setConverting(null);
              return done;
            }}
            onCancel={() => setConverting(null)}
          />
        )}
      </PatternFormModal>
    </View>
  );
};

/** One note in the list: its first video's still, three lines of text, then where and when. */
const NoteRow: React.FC<{ note: IFigureNote; onPress: () => void }> = ({
  note,
  onPress,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const thumbnail = useNoteThumbnail(note.videoRefs[0]);
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={note.text ?? t("noteVideoOnly")}
      accessibilityHint={t("noteOpenHint")}
      style={styles.row}
    >
      {note.videoRefs.length > 0 && (
        <View style={styles.thumb}>
          {thumbnail ? (
            <Image source={{ uri: thumbnail }} style={styles.thumbImage} />
          ) : (
            <Icon
              name="play-circle-outline"
              size={theme.iconSize.md}
              color={theme.colors.textMuted}
            />
          )}
        </View>
      )}
      <View style={styles.rowBody}>
        <Text style={styles.rowText} numberOfLines={3}>
          {note.text ?? t("noteVideoOnly")}
        </Text>
        <NoteMeta note={note} compact />
      </View>
    </Tappable>
  );
};

/** Where in the figure, when it was added, how many videos, and (not compact) its tags. */
const NoteMeta: React.FC<{ note: IFigureNote; compact?: boolean }> = ({
  note,
  compact,
}) => {
  const { t, i18n } = useTranslation();
  const parts = [
    note.position && t(modifierPositionKey(note.position)),
    note.createdAt &&
      new Date(note.createdAt).toLocaleDateString(i18n.language, {
        day: "numeric",
        month: "short",
      }),
    note.videoRefs.length > 1 &&
      t("videosCountA11y", { n: note.videoRefs.length }),
    compact && note.tags?.length && note.tags.join(", "),
  ].filter(Boolean);
  return (
    <>
      {parts.length > 0 && <Text style={styles.meta}>{parts.join(" · ")}</Text>}
      {!compact && !!note.tags?.length && (
        <View style={styles.tags}>
          {note.tags.map((tag) => (
            <View key={tag} style={styles.tagItem}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create((theme) => ({
  section: { marginVertical: theme.space.sm, gap: theme.space.xs },
  header: {
    ...getCommonRow(),
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: getCommonLabel(theme),
  link: { ...theme.typography.label, color: theme.colors.primary },
  hint: { ...theme.typography.bodySmall, color: theme.colors.textMuted },
  addButton: { alignSelf: "flex-start" },
  row: {
    ...getCommonRow(),
    gap: theme.space.sm,
    alignItems: "flex-start",
    paddingVertical: theme.space.xs,
  },
  thumb: {
    width: 72,
    height: 48,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceVariant,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },
  rowBody: { flex: 1, gap: theme.space.xxs },
  rowText: { ...theme.typography.bodySmall, color: theme.colors.text },
  meta: { ...theme.typography.caption, color: theme.colors.textMuted },
  tags: { ...getCommonRow(), flexWrap: "wrap", gap: theme.space.xs },
  tagItem: getCommonTagItem(theme),
  tagText: getCommonTagText(theme),
  sheet: getCommonFormSheet(theme),
  sheetTitle: {
    ...theme.typography.title,
    color: theme.colors.text,
    marginBottom: theme.space.sm,
  },
  text: {
    ...theme.typography.body,
    color: theme.colors.text,
    marginVertical: theme.space.sm,
  },
  buttonRow: {
    ...getCommonRow(),
    gap: theme.space.sm,
    marginTop: theme.space.sm,
  },
  footerButton: { flex: 1 },
}));

export default FigureNotes;
