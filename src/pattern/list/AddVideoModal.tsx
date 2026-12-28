import React, { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "@/src/common/ui";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import BottomSheet from "@/src/common/components/BottomSheet";
import {
  getCommonInput,
  getCommonLabel,
  getCommonRow,
} from "@/src/common/utils/CommonStyles";
import { RevealTextInput } from "@/src/common/components/reveal";
import { playsInApp } from "@/src/videoLinks/videoLinks";
import { playableLink } from "@/src/common/utils/videoHosts";
import { extractYouTubeVideoId } from "@/src/common/utils/YouTubeUtils";
import { readClipTimes } from "@/src/common/utils/TImeUtils";
import ClipTimeFields, {
  ClipTimeText,
} from "@/src/common/components/ClipTimeFields";
import type { IVideoReference } from "@/src/pattern/types/IPatternList";

export type AddVideoModalProps = {
  visible: boolean;
  onClose: () => void;
  onPickFromLibrary: () => void;
  /** The link as the video to add, with the part of it to play. */
  onAddUrl: (ref: IVideoReference) => void;
  /**
   * Offers an end time for a YouTube link, to play one part of a long video (#145). Off where
   * the whole video is needed, as for a sequence's steps.
   */
  withEndTime?: boolean;
};

const AddVideoModal: React.FC<AddVideoModalProps> = ({
  visible,
  onClose,
  onPickFromLibrary,
  onAddUrl,
  withEndTime = true,
}) => {
  const { theme } = useUnistyles();
  const { t } = useTranslation();

  const [url, setUrl] = useState("");
  const [times, setTimes] = useState<ClipTimeText>({ start: "", end: "" });
  const [timeError, setTimeError] = useState("");
  const [urlError, setUrlError] = useState("");
  /** The link already warned about as one DPM cannot play; adding it again goes ahead. */
  const [warned, setWarned] = useState("");

  const handleClose = () => {
    setUrl("");
    setTimes({ start: "", end: "" });
    setUrlError("");
    setTimeError("");
    setWarned("");
    onClose();
  };

  const handlePickFromLibrary = () => {
    handleClose();
    onPickFromLibrary();
  };

  const warning = !!url.trim() && warned === url.trim();

  // Only YouTube's player stops at a given time, so only a YouTube link is offered one.
  const offersEnd = withEndTime && !!extractYouTubeVideoId(url.trim());

  const handleAddUrl = () => {
    const trimmed = url.trim();
    if (!trimmed) {
      setUrlError(t("videoUrlRequired"));
      return;
    }
    // Basic URL validation
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      setUrlError(t("videoUrlInvalid"));
      return;
    }
    if (!playsInApp(trimmed) && warned !== trimmed) {
      setWarned(trimmed);
      return;
    }
    const clip = readClipTimes(times.start, times.end, offersEnd);
    if (clip.error) {
      setTimeError(clip.error);
      return;
    }
    handleClose();
    onAddUrl({ type: "url", value: playableLink(trimmed), ...clip });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title={t("addVideo")}
      minHeight="40%"
      maxHeight="70%"
    >
      <View style={styles.section}>
        <Button
          title={t("addFromLibrary")}
          icon="folder-image"
          onPress={handlePickFromLibrary}
        />
      </View>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>{t("or")}</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>{t("addFromUrl")}</Text>
        <RevealTextInput
          style={[styles.input, urlError ? styles.inputError : null]}
          placeholder={t("videoUrl")}
          placeholderTextColor={theme.colors.textMuted}
          value={url}
          onChangeText={(text) => {
            setUrl(text);
            if (urlError) setUrlError("");
          }}
          autoCapitalize="none"
          keyboardType="url"
        />
        {!!urlError && <Text style={styles.errorText}>{urlError}</Text>}
        <ClipTimeFields
          value={times}
          onChange={(next) => {
            setTimes(next);
            if (timeError) setTimeError("");
          }}
          withEnd={offersEnd}
          error={timeError}
        />
        {warning && (
          <Text style={styles.errorText}>{t("videoLinkWontPlay")}</Text>
        )}
        <Button
          title={warning ? t("videoLinkUseAnyway") : t("addUrl")}
          icon="link-variant"
          onPress={handleAddUrl}
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create((theme) => {
  const baseInput = getCommonInput(theme);
  return {
    section: {
      marginBottom: theme.space.sm,
    },
    label: {
      ...getCommonLabel(theme),
      marginBottom: theme.space.xs,
    },
    input: {
      ...baseInput,
      marginBottom: theme.space.sm,
    },
    inputError: {
      borderColor: theme.colors.danger,
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
      marginBottom: theme.space.sm,
    },
    dividerRow: {
      ...getCommonRow(),
      alignItems: "center",
      marginVertical: theme.space.md,
      gap: theme.space.sm,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: theme.colors.border,
    },
    dividerText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textMuted,
    },
  };
});

export default AddVideoModal;
