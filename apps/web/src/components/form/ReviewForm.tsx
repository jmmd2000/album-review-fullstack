import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useAuth } from "@/auth/useAuth";
import { useGenreSuggestions } from "@/hooks/useGenreSuggestions";
import { coverColourStyle } from "@/lib/coverColours";
import { morphProps } from "@/lib/coverMorph";
import { focusPageHeading } from "@/lib/pageFocus";
import { toast } from "@/lib/toast";
import { AlbumBackdrop } from "@/components/album/AlbumBackdrop";
import { CoverHighlight } from "@/components/album/CoverHighlight";
import { CoverToolbar } from "@/components/album/CoverToolbar";
import { AlbumArtistsField } from "@/components/form/AlbumArtistsField";
import { BonusSlider } from "@/components/form/BonusSlider";
import { ColourSwatches } from "@/components/form/ColourSwatches";
import { GenreChips } from "@/components/form/GenreChips";
import { LoginNotice } from "@/components/form/LoginNotice";
import { ReviewSummary } from "@/components/form/ReviewSummary";
import { ReviewTextInput } from "@/components/form/ReviewTextInput";
import { TrackRater } from "@/components/form/TrackRater";
import { Checkbox } from "@/components/ui/Checkbox";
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
  /** Shown with the score and the Save button, such as when the draft last saved */
  status?: ReactNode;
}

/**
 * The review form for a new or an existing review: the track ratings, the review text, the cover colours,
 * the genres and the artist options, with the live score and the Save button always in view.
 * The page glows in the cover colours as they change. Nothing in the form can change while it saves.
 * When the login ends, a notice over the form asks to log in again.
 */
export function ReviewForm({ albumID, albumName, artistName, cover, albumArtists, initialValues, genreOptions, onSave, onCancel, onChange, notice, status }: ReviewFormProps) {
  const { isAdmin, checkLogin } = useAuth();
  const [values, setValues] = useState(initialValues);
  const genreSuggestions = useGenreSuggestions(albumID);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const headRef = useRef<HTMLDivElement>(null);

  // The form can show after the page has opened, such as when the login is still being checked, and then nothing has the focus
  useEffect(() => {
    if (document.activeElement === document.body) focusPageHeading();
  }, []);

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
    setSaveFailed(false);
    try {
      await toast.promise(onSave(values), { loading: "Saving the review…", success: "Review saved", error: "The review couldn't be saved. Try again." });
    } catch (error) {
      setSaving(false);
      setSaveFailed(true);
      checkLogin(error);
    }
  };

  const runtimeMinutes = Math.round(values.tracks.reduce((total, track) => total + track.duration, 0) / 60000);

  return (
    <div className={`${coverColours.coverColours} ${styles.page} ${isAdmin ? "" : styles.loggedOut}`} style={coverColourStyle(values.colours)}>
      <AlbumBackdrop until={headRef} />
      <CoverHighlight colours={values.colours} />
      <CoverToolbar colours={values.colours} />
      {!isAdmin && <LoginNotice />}
      <form className={styles.split} onSubmit={event => void handleSubmit(event)}>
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
        </fieldset>

        <div className={styles.aside}>
          <ReviewSummary
            tracks={values.tracks}
            bonus={values.bonus}
            saving={saving}
            saveFailed={saveFailed}
            cover={cover && <img className={styles.cover} src={cover.url} alt={`${albumName} cover`} width={cover.width} height={cover.height} {...morphProps("album", albumID)} />}
            status={status}
          />
        </div>
      </form>
    </div>
  );
}
