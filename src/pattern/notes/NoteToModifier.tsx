import React, { useState } from "react";
import { Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { Button, Chip } from "@/src/common/ui";
import { RevealTextInput } from "@/src/common/components/reveal";
import RevealScrollView from "@/src/common/components/RevealScrollView";
import {
  getCommonInput,
  getCommonLabel,
  getCommonRow,
} from "@/src/common/utils/CommonStyles";
import { modifierPositionKey } from "@/src/pattern/list/modifierView";
import {
  IFigureNote,
  IModifier,
  IPattern,
  ModifierPosition,
} from "@/src/pattern/types/IPatternList";
import { NoteModifierTarget, noteFitsVariant } from "./convertNote";
import { POSITIONS } from "./NoteForm";

interface NoteToModifierProps {
  pattern: IPattern;
  note: IFigureNote;
  modifiers: IModifier[];
  /** Resolves false when the save was refused; the form then stays open. */
  onConfirm: (target: NoteModifierTarget) => Promise<boolean>;
  onCancel: () => void;
}

/** A modifier name long enough for any, as the modifier form allows. */
const MAX_MODIFIER_NAME = 100;

/**
 * _Make it a modifier_ (#186): pick one of the list's attached modifiers (this figure's first),
 * or name a new one with a position (the note's, if it has one). The note's videos and text
 * then become this figure's variant of it. A modifier whose variant would pass the video limit
 * can't be picked; universal ones aren't offered, as their videos are every figure's.
 */
const NoteToModifier: React.FC<NoteToModifierProps> = ({
  pattern,
  note,
  modifiers,
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const attached = modifiers.filter((m) => !m.universal);
  const onFigure = (m: IModifier) =>
    pattern.modifierRefs.some((r) => r.modifierId === m.id);
  const offered = [
    ...attached.filter(onFigure),
    ...attached.filter((m) => !onFigure(m)),
  ];
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [position, setPosition] = useState<ModifierPosition>(
    note.position ?? "amends",
  );
  const [refused, setRefused] = useState(false);
  const target: NoteModifierTarget | null = pickedId
    ? { modifierId: pickedId }
    : name.trim()
      ? { name, position }
      : null;

  const confirm = async () => {
    if (!target) return;
    setRefused(!(await onConfirm(target)));
  };

  return (
    <View style={styles.form}>
      <RevealScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t("noteToModifier")}</Text>
        <Text style={styles.hint}>
          {t("noteToModifierHint", { name: pattern.name })}
        </Text>
        {offered.length > 0 && (
          <>
            <Text style={styles.label}>{t("noteToModifierPick")}</Text>
            <View style={styles.chips}>
              {offered.map((m) => {
                const fits = noteFitsVariant(pattern, note, m);
                return (
                  <Chip
                    key={m.id}
                    label={m.name}
                    badge={t(modifierPositionKey(m.position))}
                    selected={pickedId === m.id}
                    disabled={!fits}
                    accessibilityHint={
                      fits ? undefined : t("noteToModifierFull")
                    }
                    onPress={() => {
                      setPickedId(pickedId === m.id ? null : m.id);
                      setName("");
                      setRefused(false);
                    }}
                  />
                );
              })}
            </View>
          </>
        )}
        <Text style={styles.label}>
          {t(offered.length > 0 ? "noteToModifierOrNew" : "noteToModifierNew")}
        </Text>
        <RevealTextInput
          placeholder={t("noteToModifierNamePlaceholder")}
          accessibilityLabel={t("noteToModifierNew")}
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (text.trim()) setPickedId(null);
            setRefused(false);
          }}
          maxLength={MAX_MODIFIER_NAME}
          style={styles.input}
          placeholderTextColor={theme.colors.textMuted}
        />
        {!pickedId && (
          <View style={styles.chips}>
            {POSITIONS.map((p) => (
              <Chip
                key={p}
                label={t(modifierPositionKey(p))}
                selected={position === p}
                onPress={() => setPosition(p)}
              />
            ))}
          </View>
        )}
        {refused && <Text style={styles.error}>{t("noteToModifierFull")}</Text>}
      </RevealScrollView>
      <View style={styles.buttonRow}>
        <Button
          title={t("cancel")}
          variant="secondary"
          onPress={onCancel}
          style={styles.footerButton}
        />
        <Button
          title={t("noteToModifierConfirm")}
          onPress={confirm}
          disabled={!target}
          style={styles.footerButton}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  form: { flexShrink: 1 },
  title: {
    ...theme.typography.title,
    color: theme.colors.text,
    marginBottom: theme.space.xs,
  },
  hint: { ...theme.typography.caption, color: theme.colors.textMuted },
  error: {
    ...theme.typography.caption,
    color: theme.colors.danger,
    marginTop: theme.space.xs,
  },
  label: { ...getCommonLabel(theme), marginTop: theme.space.md },
  input: { ...getCommonInput(theme), marginBottom: theme.space.xs },
  chips: { ...getCommonRow(), gap: theme.space.xs, flexWrap: "wrap" },
  buttonRow: {
    ...getCommonRow(),
    gap: theme.space.sm,
    marginTop: theme.space.sm,
  },
  footerButton: { flex: 1 },
}));

export default NoteToModifier;
