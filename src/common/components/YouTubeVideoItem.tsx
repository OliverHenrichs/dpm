import { FC } from "react";
import YoutubePlayer from "react-native-youtube-iframe";
import { IVideoReference } from "@/src/pattern/types/IPatternList";
import {
  extractYouTubeVideoId,
  youTubeClipParams,
} from "@/src/common/utils/YouTubeUtils";

export type YouTubeVideoItemProps = {
  videoRef: IVideoReference;
  width: number;
  /** Defaults to the 200 the pattern details use. */
  height?: number;
};

/** YouTube player for native platforms – renders the player inside a WebView. */
const YouTubeVideoItem: FC<YouTubeVideoItemProps> = ({
  videoRef,
  width,
  height = 200,
}) => {
  const videoId = extractYouTubeVideoId(videoRef.value) ?? "";
  return (
    <YoutubePlayer
      height={height}
      width={width}
      videoId={videoId}
      play={false}
      initialPlayerParams={youTubeClipParams(videoRef)}
    />
  );
};

export default YouTubeVideoItem;
