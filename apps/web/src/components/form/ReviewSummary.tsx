import { useLayoutEffect } from "react";
import { calculateAlbumScore } from "@shared/helpers/calculateAlbumScore";
import { scoreTier } from "@shared/helpers/ratingTiers";
import { useCountUp } from "@/hooks/useCountUp";
import { useElementHeight } from "@/hooks/useElementHeight";
import { tierColourVar } from "@/lib/tierColours";
import { formatBonus } from "@/lib/reviewForm";
import { Button } from "@/components/ui/Button";
import { RollingText } from "@/components/ui/RollingText";
import styles from "./ReviewSummary.module.css";

import type { ReactNode } from "react";
import type { DisplayTrack } from "@shared/types";

interface ReviewSummaryProps {
  tracks: DisplayTrack[];
  bonus: number;
  saving: boolean;
  /** True after a save that failed, until the next one starts */
  saveFailed: boolean;
  /** The album's cover, left out where the summary is a bar */
  cover?: ReactNode;
  /** The draft's status */
  status?: ReactNode;
}

/**
 * The live score, the Save button and how the last saves went. It has to be inside the review's form.
 * It is a column that stays in view on a wide page, and a bar at the bottom of the screen on a narrow one.
 */
export function ReviewSummary({ tracks, bonus, saving, saveFailed, cover, status }: ReviewSummaryProps) {
  const [summaryRef, height] = useElementHeight<HTMLDivElement>();

  // The page's scroll padding and the toasts are outside this component, and both have to clear the bar
  useLayoutEffect(() => {
    if (height === null) return;
    document.documentElement.style.setProperty("--review-summary-height", `${height}px`);
    return () => {
      document.documentElement.style.removeProperty("--review-summary-height");
    };
  }, [height]);

  return (
    <div ref={summaryRef} className={styles.summary}>
      {cover}
      <LiveScore tracks={tracks} bonus={bonus} />
      <Button type="submit" variant="primary" className={styles.save} disabled={saving}>
        {saving ? "Saving…" : "Save review"}
      </Button>
      <div className={styles.messages}>
        {saveFailed && <p className={styles.failed}>Review not saved. Try again.</p>}
        {status}
      </div>
    </div>
  );
}

interface LiveScoreProps {
  tracks: DisplayTrack[];
  bonus: number;
}

/** The score the ratings and the bonus add up to so far, with its tier and a line on how it's made. */
function LiveScore({ tracks, bonus }: LiveScoreProps) {
  const ratedCount = tracks.filter(track => (track.rating ?? 0) > 0).length;
  const { baseScore, finalScore } = calculateAlbumScore(tracks, bonus);
  const tier = ratedCount > 0 ? scoreTier(finalScore) : "Unrated";
  const roundedScore = Math.ceil(finalScore);
  const shownScore = useCountUp(roundedScore, roundedScore);

  return (
    <div className={styles.live} style={{ color: tierColourVar(tier) }} aria-live="polite">
      {/* Screen readers get only the final score, not every number on the way to it */}
      <span className={styles.number} aria-hidden="true">
        {ratedCount > 0 ? shownScore : "-"}
      </span>
      <span className={styles.screenReaderOnly}>{ratedCount > 0 ? roundedScore : "No score yet"}</span>
      <div>
        <div className={styles.word}>
          <RollingText text={tier} value={finalScore} />
        </div>
        <div className={styles.sum}>
          {ratedCount} of {tracks.length} rated
          <span className={styles.breakdown}>
            . {baseScore} from the tracks, {bonus === 0 ? "no bonus" : `${formatBonus(bonus)} bonus`}.
          </span>
        </div>
      </div>
    </div>
  );
}
