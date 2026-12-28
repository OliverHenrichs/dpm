import React, { useState } from "react";
import { Modal, Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { Button, Tappable } from "@/src/common/ui";
import ModalOverlay from "@/src/common/components/ModalOverlay";
import AppDialog from "@/src/common/components/AppDialog";
import VideoCarousel from "@/src/common/components/VideoCarousel";
import RevealScrollView from "@/src/common/components/RevealScrollView";
import { RevealTextInput } from "@/src/common/components/reveal";
import {
  getCommonFormSheet,
  getCommonInput,
  getCommonLabel,
  getCommonRow,
} from "@/src/common/utils/CommonStyles";
import { PatternFormModal } from "@/src/pattern/list/EditPatternModal";
import { usePatternCrud } from "@/src/pattern/list/hooks/usePatternCrud";
import { IFigureNote, IModifierGroup } from "@/src/pattern/types/IPatternList";
import NoteForm from "./NoteForm";
import { NoteMeta, NoteRow } from "./FigureNotes";
import { MAX_NOTES } from "./notes";

/** A modifier name long enough for any, as the modifier form allows. */
const MAX_MODIFIER_NAME = 100;

/**
 * A modifier group's _Notes_ in its card (#186, phase 3): as a figure's, without _Where in the
 * figure_ or _Leads into_. _Make it a modifier_ on one makes a new universal modifier in the
 * group. Mutations go through `usePatternCrud`.
 */
const GroupNotes: React.FC<{ group: IModifierGroup }> = ({ group }) => {
  const { t } = useTranslation();
  const {
    activeList,
    patterns,
    patternTypes,
    modifiers,
    isReadonly,
    saveGroupNote,
    deleteGroupNote,
    groupNoteToModifier,
  } = usePatternCrud();
  const editable = !!activeList && !isReadonly;
  const notes = group.notes ?? [];
  const [openId, setOpenId] = useState<string | null>(null);
  // The form: a new note (null) or the one being edited.
  const [editing, setEditing] = useState<IFigureNote | null | undefined>(
    undefined,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [converting, setConverting] = useState<IFigureNote | null>(null);
  const open = notes.find((note) => note.id === openId);

  if (notes.length === 0 && !editable) return null;

  return (
    <View style={styles.section} testID={`group-notes-${group.id}`}>
      <View style={styles.header}>
        <Text style={styles.label}>
          {notes.length > 0
            ? t("notesCount", { count: notes.length })
            : t("notes")}
        </Text>
        {editable && notes.length < MAX_NOTES && (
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
        <Text style={styles.hint}>{t("modifierGroupNotesHint")}</Text>
      ) : (
        [...notes]
          .reverse()
          .map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              patterns={patterns}
              modifiers={modifiers}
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
                  {t("noteOnFigure", { name: group.name })}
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
                  onPress={() => {
                    setConverting(open ?? null);
                    setOpenId(null);
                  }}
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
          message={t("groupNoteDeleteMessage")}
          closeLabel={t("cancel")}
          onClose={() => setConfirmDelete(false)}
          confirmLabel={t("delete")}
          confirmDestructive
          onConfirm={async () => {
            setConfirmDelete(false);
            if (open) await deleteGroupNote(group.id, open.id);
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
            key={editing?.id ?? "new"}
            subject={{ kind: "group", group }}
            patterns={patterns}
            patternTypes={patternTypes}
            modifiers={modifiers}
            note={editing ?? undefined}
            onSave={async (note) => {
              const saved = await saveGroupNote(group.id, note);
              if (saved) setEditing(undefined);
              return saved;
            }}
            onCancel={() => setEditing(undefined)}
          />
        )}
      </PatternFormModal>

      <PatternFormModal
        visible={converting !== null}
        onRequestClose={() => setConverting(null)}
      >
        {converting && (
          <GroupNoteToModifier
            group={group}
            onConfirm={async (name) => {
              const done = await groupNoteToModifier(
                group.id,
                converting.id,
                name,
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

/** _Make it a modifier_ on a group's note: only a name, as the group gives the rest. */
const GroupNoteToModifier: React.FC<{
  group: IModifierGroup;
  onConfirm: (name: string) => Promise<boolean>;
  onCancel: () => void;
}> = ({ group, onConfirm, onCancel }) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [name, setName] = useState("");
  return (
    <View style={styles.form}>
      <RevealScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.sheetTitle}>{t("noteToModifier")}</Text>
        <Text style={styles.hint}>
          {t("groupNoteToModifierHint", { name: group.name })}
        </Text>
        <Text style={styles.formLabel}>{t("modifierName")}</Text>
        <RevealTextInput
          placeholder={t("noteToModifierNamePlaceholder")}
          accessibilityLabel={t("modifierName")}
          value={name}
          onChangeText={setName}
          maxLength={MAX_MODIFIER_NAME}
          style={styles.input}
          placeholderTextColor={theme.colors.textMuted}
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
          title={t("groupNoteToModifierConfirm")}
          onPress={() => onConfirm(name)}
          disabled={!name.trim()}
          style={styles.footerButton}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  section: { marginTop: theme.space.sm, gap: theme.space.xs },
  header: {
    ...getCommonRow(),
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: getCommonLabel(theme),
  formLabel: { ...getCommonLabel(theme), marginTop: theme.space.sm },
  link: { ...theme.typography.label, color: theme.colors.primary },
  hint: { ...theme.typography.bodySmall, color: theme.colors.textMuted },
  sheet: getCommonFormSheet(theme),
  form: { flexShrink: 1 },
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
  input: getCommonInput(theme),
  buttonRow: {
    ...getCommonRow(),
    gap: theme.space.sm,
    marginTop: theme.space.sm,
  },
  footerButton: { flex: 1 },
}));

export default GroupNotes;
