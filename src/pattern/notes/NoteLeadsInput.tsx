import React, { useState } from "react";
import { Text, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { Button, Chip, IconButton, Tappable } from "@/src/common/ui";
import { RevealTextInput } from "@/src/common/components/reveal";
import {
  getCommonInput,
  getCommonLabel,
  getCommonRow,
} from "@/src/common/utils/CommonStyles";
import ModifierPillStrip from "@/src/pattern/list/ModifierPillStrip";
import {
  IModifier,
  INoteOption,
  INoteTarget,
  IPattern,
} from "@/src/pattern/types/IPatternList";
import { generateUUID, PatternType } from "@/src/pattern/types/PatternType";
import LeadPicker from "./LeadPicker";
import {
  MAX_NOTE_OPTIONS,
  MAX_OPTION_TARGETS,
  MAX_OPTION_TEXT,
  targetLabel,
} from "./leads";

interface NoteLeadsInputProps {
  options: INoteOption[];
  carriesOn: boolean;
  onChange: (options: INoteOption[], carriesOn: boolean) => void;
  patterns: IPattern[];
  patternTypes: PatternType[];
  modifiers: IModifier[];
}

const newOption = (): INoteOption => ({ id: generateUUID(), targets: [] });

/**
 * _Leads into (optional)_ in the note form (#186, phase 2): the options so far, each one or more
 * figures (any of which it can end in, each maybe as a variant) and a line, then _Carries on_.
 * An option left without figures is dropped on save (`cleanOptions`).
 */
const NoteLeadsInput: React.FC<NoteLeadsInputProps> = ({
  options,
  carriesOn,
  onChange,
  patterns,
  patternTypes,
  modifiers,
}) => {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  // The option whose figures the picker shows, by id.
  const [picking, setPicking] = useState<string | null>(null);
  // The target whose variant strip is open: "optionId:index".
  const [varying, setVarying] = useState<string | null>(null);
  const pickedOption = options.find((o) => o.id === picking);

  const setOptions = (next: INoteOption[]) => onChange(next, carriesOn);
  const update = (id: string, change: (o: INoteOption) => INoteOption) =>
    setOptions(options.map((o) => (o.id === id ? change(o) : o)));

  const startOption = () => {
    const option = newOption();
    setOptions([...options, option]);
    setPicking(option.id);
  };

  const toggle = (patternId: number) => {
    if (!picking) return;
    update(picking, (o) => {
      const has = o.targets.some((target) => target.patternId === patternId);
      if (has)
        return {
          ...o,
          targets: o.targets.filter((tg) => tg.patternId !== patternId),
        };
      if (o.targets.length >= MAX_OPTION_TARGETS) return o;
      return { ...o, targets: [...o.targets, { patternId }] };
    });
  };

  const setVariant = (
    optionId: string,
    index: number,
    modifierId: string | null,
  ) =>
    update(optionId, (o) => ({
      ...o,
      targets: o.targets.map((target, i) => {
        if (i !== index) return target;
        const plain: INoteTarget = { patternId: target.patternId };
        return modifierId ? { ...plain, modifierId } : plain;
      }),
    }));

  const lastHasFigures =
    options.length === 0 || options[options.length - 1].targets.length > 0;

  return (
    <View testID="note-leads">
      <Text style={styles.label}>{t("noteLeadsInto")}</Text>
      {options.map((option, n) => (
        <View key={option.id} style={styles.option}>
          <View style={styles.optionHeader}>
            <Text style={styles.optionTitle}>
              {t("noteLeadsOption", { n: n + 1 })}
            </Text>
            <IconButton
              icon="close"
              size={theme.iconSize.sm}
              onPress={() => setOptions(options.filter((o) => o !== option))}
              accessibilityLabel={t("noteLeadsRemoveOption", { n: n + 1 })}
            />
          </View>
          {option.targets.map((target, index) => {
            const pattern = patterns.find((p) => p.id === target.patternId);
            if (!pattern) return null;
            const key = `${option.id}:${index}`;
            const label = targetLabel(target, patterns, modifiers) ?? "";
            return (
              <View key={key}>
                <View style={styles.targetRow}>
                  <Tappable
                    onPress={() => setVarying(varying === key ? null : key)}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityHint={t("noteLeadsVariantHint")}
                    style={styles.targetName}
                  >
                    <Text style={styles.targetText}>{label}</Text>
                  </Tappable>
                  <IconButton
                    icon="close"
                    size={theme.iconSize.sm}
                    onPress={() => {
                      setVarying(null);
                      update(option.id, (o) => ({
                        ...o,
                        targets: o.targets.filter((_, i) => i !== index),
                      }));
                    }}
                    accessibilityLabel={t("noteLeadsRemoveFigure", {
                      name: pattern.name,
                    })}
                  />
                </View>
                {varying === key && (
                  <ModifierPillStrip
                    modifiers={modifiers}
                    modifierRefs={pattern.modifierRefs ?? []}
                    baseVideoCount={0}
                    selectedModifierId={target.modifierId ?? null}
                    onSelect={(modifierId) =>
                      setVariant(option.id, index, modifierId)
                    }
                    hideHint
                  />
                )}
              </View>
            );
          })}
          {option.targets.length < MAX_OPTION_TARGETS && (
            <Tappable
              onPress={() => setPicking(option.id)}
              accessibilityRole="button"
              accessibilityLabel={t("noteLeadsAddFigureA11y")}
              hitSlop={8}
              style={styles.addFigure}
            >
              <Text style={styles.link}>{t("noteLeadsAddFigure")}</Text>
            </Tappable>
          )}
          <RevealTextInput
            placeholder={t("noteLeadsTextPlaceholder")}
            accessibilityLabel={t("noteLeadsText", { n: n + 1 })}
            value={option.text ?? ""}
            onChangeText={(text) => update(option.id, (o) => ({ ...o, text }))}
            maxLength={MAX_OPTION_TEXT}
            style={styles.input}
            placeholderTextColor={theme.colors.textMuted}
          />
        </View>
      ))}
      <View style={styles.actions}>
        {options.length < MAX_NOTE_OPTIONS && lastHasFigures && (
          <Button
            title={t(
              options.length === 0 ? "noteLeadsFigure" : "noteLeadsAnother",
            )}
            icon="plus"
            variant="outline"
            size="sm"
            onPress={startOption}
          />
        )}
        <Chip
          label={t("noteCarriesOn")}
          selected={carriesOn}
          onPress={() => onChange(options, !carriesOn)}
        />
      </View>
      <LeadPicker
        visible={!!pickedOption}
        patterns={patterns}
        patternTypes={patternTypes}
        picked={pickedOption?.targets.map((tg) => tg.patternId) ?? []}
        onToggle={toggle}
        onClose={() => setPicking(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  label: { ...getCommonLabel(theme), marginTop: theme.space.sm },
  option: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.space.sm,
    marginTop: theme.space.xs,
    gap: theme.space.xxs,
  },
  optionHeader: {
    ...getCommonRow(),
    justifyContent: "space-between",
    alignItems: "center",
  },
  optionTitle: { ...theme.typography.label, color: theme.colors.textMuted },
  targetRow: { ...getCommonRow(), alignItems: "center" },
  targetName: { flex: 1, paddingVertical: theme.space.xxs },
  targetText: { ...theme.typography.body, color: theme.colors.text },
  addFigure: { alignSelf: "flex-start", paddingVertical: theme.space.xxs },
  link: { ...theme.typography.label, color: theme.colors.primary },
  input: getCommonInput(theme),
  actions: {
    ...getCommonRow(),
    gap: theme.space.sm,
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: theme.space.xs,
  },
}));

export default NoteLeadsInput;
