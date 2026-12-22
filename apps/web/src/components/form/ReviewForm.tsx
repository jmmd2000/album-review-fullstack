import { useRef, useState } from "react";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { calculateAlbumScore } from "@shared/helpers/calculateAlbumScore";
import { scoreTier } from "@shared/helpers/ratingTiers";
import { useAuth } from "@/auth/useAuth";
import { useCountUp } from "@/hooks/useCountUp";
import { useGenreSuggestions } from "@/hooks/useGenreSuggestions";
import { coverColourStyle } from "@/lib/coverColours";
import { morphProps } from "@/lib/coverMorph";
import { tierColourVar } from "@/lib/tierColours";
import { formatBonus } from "@/lib/reviewForm";
import { toast } from "@/lib/toast";
import { AlbumBackdrop } from "@/components/album/AlbumBackdrop";
import { CoverHighlight } from "@/components/album/CoverHighlight";
import { CoverToolbar } from "@/components/album/CoverToolbar";
import { AlbumArtistsField } from "@/components/form/AlbumArtistsField";
import { BonusSlider } from "@/components/form/BonusSlider";
import { ColourSwatches } from "@/components/form/ColourSwatches";
import { GenreChips } from "@/components/form/GenreChips";
import { LoginNotice } from "@/components/form/LoginNotice";
import { ReviewTextInput } from "@/components/form/ReviewTextInput";
import { TrackRater } from "@/components/form/TrackRater";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { RollingText } from "@/components/ui/RollingText";
import coverColours from "@/styles/coverColours.module.css";
import tap from "@/styles/tapArea.module.css";
import styles from "./ReviewForm.module.css";

import type { FormEvent, ReactNode } from "react";
import type { AlbumArtist, DisplayTrack, GenreCount, SpotifyImage } from "@shared/types";
import type { ReviewFormValues } from "@/lib/reviewForm";

interface ReviewFormProps {
  /** The album's Spotify ID, so its cover can transition in from the album page and back */
  albumID: string;
  albumName: string;
  artistName: string;
  /** The official 640px cover */
  cover: SpotifyImage | undefined;
  /** Every artist on the album. With more than one, the form asks which are credited. */
  albumArtists: AlbumArtist[];
  initialValues: ReviewFormValues;
  /** Every genre with its album count, most used first, offered while typing a genre */
  genreOptions: GenreCount[];
  /** Saves the review. The form shows a toast while it runs. */
  onSave: (values: ReviewFormValues) => Promise<unknown>;
  onCancel: () => void;
  /** Called with the new values after every change */
  onChange?: (values: ReviewFormValues) => void;
  /** Shown under the title, such as the bar for a draft */
  notice?: ReactNode;
  /** Shown next to the Save button, such as when the draft last saved */
  status?: ReactNode;
}

/**
 * The review form for a new or an existing review: the cover and the live score in a sticky column,
 * then the track ratings, the review text, the cover colours, the genres and the artist options.
 * The page glows in the cover colours as they change. Nothing in the form can change while it saves.
 * When the login ends, a notice over the form asks to log in again.
 */
export function ReviewForm({ albumID, albumName, artistName, cover, albumArtists, initialValues, genreOptions, onSave, onCancel, onChange, notice, status }: ReviewFormProps) {
  const { isAdmin, checkLogin } = useAuth();
  const [values, setValues] = useState(initialValues);
  const genreSuggestions = useGenreSuggestions(albumID);
  const [saving, setSaving] = useState(false);
  const headRef = useRef<HTMLDivElement>(null);

  const update = (changes: Partial<ReviewFormValues>) => {
    const next = { ...values, ...changes };
    setValues(next);
    onChange?.(next);
  };

  const changeTrack = (index: number, changes: Partial<DisplayTrack>) => update({ tracks: values.tracks.map((track, position) => (position === index ? { ...track, ...changes } : track)) });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await toast.promise(onSave(values), { loading: "Saving the review…", success: "Review saved", error: "The review couldn't be saved. Try again." });
    } catch (error) {
      setSaving(false);
      checkLogin(error);
    }
  };

  const ratedCount = values.tracks.filter(track => (track.rating ?? 0) > 0).length;
  const runtimeMinutes = Math.round(values.tracks.reduce((total, track) => total + track.duration, 0) / 60000);

  return (
    <div className={`${coverColours.coverColours} ${styles.page}`} style={coverColourStyle(values.colours)}>
      <AlbumBackdrop until={headRef} />
      <CoverHighlight colours={values.colours} />
      <CoverToolbar colours={values.colours} />
      {!isAdmin && <LoginNotice />}
      <form className={styles.split} onSubmit={event => void handleSubmit(event)}>
        <div className={styles.aside}>
          {cover && <img className={styles.cover} src={cover.url} alt={`${albumName} cover`} width={cover.width} height={cover.height} {...morphProps("album", albumID)} />}
          <LiveScore tracks={values.tracks} bonus={values.bonus} ratedCount={ratedCount} />
        </div>

        <div ref={headRef} className={styles.head}>
          <button type="button" className={`${styles.back} ${tap.tapArea}`} onClick={onCancel}>
            <ArrowLeftIcon weight="bold" aria-hidden="true" /> Cancel
          </button>
          <h1 className={styles.title}>{albumName}</h1>
          <p className={styles.byline}>
            {artistName}
            <span>
              {values.tracks.length} {values.tracks.length === 1 ? "track" : "tracks"}, {runtimeMinutes} min
            </span>
          </p>
          {notice && (
            <fieldset className={styles.fields} disabled={saving}>
              {notice}
            </fieldset>
          )}
        </div>

        <fieldset className={`${styles.fields} ${styles.body}`} disabled={saving}>
          <TrackRater tracks={values.tracks} onRate={(index, rating) => changeTrack(index, { rating })} onPick={(index, pick) => changeTrack(index, { pick })} />

          <div className={styles.field}>
            <BonusSlider value={values.bonus} onChange={bonus => update({ bonus })} />
          </div>

          <ReviewTextInput value={values.reviewContent} onChange={reviewContent => update({ reviewContent })} />

          <div className={styles.field}>
            <span className={styles.label}>Cover colours</span>
            <ColourSwatches colours={values.colours} onChange={colours => update({ colours })} />
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Genres</span>
            <GenreChips genres={values.genres} options={genreOptions} suggestions={genreSuggestions} onChange={genres => update({ genres })} />
          </div>

          {albumArtists.length > 1 ? (
            <div className={styles.field}>
              <span className={styles.label}>Album artists</span>
              <AlbumArtistsField
                artists={albumArtists}
                creditedIDs={values.creditedArtistIDs}
                scoreIDs={values.scoreArtistIDs}
                onChange={(creditedArtistIDs, scoreArtistIDs) => update({ creditedArtistIDs, scoreArtistIDs })}
              />
            </div>
          ) : (
            <div className={styles.field}>
              <Checkbox label="Counts towards the artist's score" checked={values.affectsArtistScore} onChange={affectsArtistScore => update({ affectsArtistScore })} />
            </div>
          )}

          <div className={styles.actions}>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving…" : "Save review"}
            </Button>
            {status}
          </div>
        </fieldset>
      </form>
    </div>
  );
}

interface LiveScoreProps {
  tracks: DisplayTrack[];
  bonus: number;
  ratedCount: number;
}

/** The score the ratings and the bonus add up to so far, with its tier and a line on how it's made. */
function LiveScore({ tracks, bonus, ratedCount }: LiveScoreProps) {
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
          {ratedCount} of {tracks.length} rated. {baseScore} from the tracks, {bonus === 0 ? "no bonus" : `${formatBonus(bonus)} bonus`}.
        </div>
      </div>
    </div>
  );
}
