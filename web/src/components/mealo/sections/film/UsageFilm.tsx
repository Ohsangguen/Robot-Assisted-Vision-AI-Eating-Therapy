"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";
import { USAGE_FILMS, type UsageFilm as Film } from "@/content/usage-film";
import type { UsageFilmFiles } from "./filmFiles";
import type { ReadFilmContent } from "./types";
import styles from "./UsageFilm.module.css";

type Props = {
  content: ReadFilmContent;
  /** which files exist in /public (checked on the server); a missing film leaves a dark placeholder */
  files: UsageFilmFiles;
  className?: string;
};

type PlayerProps = Props & {
  film: Film;
  next: Film;
  index: number;
  onNext: () => void;
};

/** The usage films as a stack: one plays, the next peeks out behind it, and the round button brings it to the front. */
export function UsageFilm(props: Props) {
  const count = USAGE_FILMS.length;
  const first = Math.max(
    0,
    USAGE_FILMS.findIndex((f) => f.id === props.content.first),
  );
  const [index, setIndex] = useState(first);
  const next = (index + 1) % count;
  return (
    <Player
      key={USAGE_FILMS[index].id}
      {...props}
      film={USAGE_FILMS[index]}
      next={USAGE_FILMS[next]}
      index={(index - first + count) % count}
      onNext={() => setIndex(next)}
    />
  );
}

/**
 * The usage film with its chapters. The film plays muted and looped while on screen; the boxes below follow
 * `currentTime`, show progress, and seek to their chapter on click or arrow keys.
 */
function Player({
  content,
  files: allFiles,
  className,
  film,
  next,
  index,
  onNext,
}: PlayerProps) {
  const { chapters } = film;
  const LAST = chapters.length - 1;
  const files = allFiles[film.id];
  const nextPoster = allFiles[next.id].poster ? next.poster : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const userPaused = useRef(false);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);

  // autoplay only while on screen; a pause the viewer chose is kept
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) userPaused.current = true;
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries[entries.length - 1].isIntersecting;
        if (seen && !userPaused.current) video.play().catch(() => undefined);
        else if (!seen) video.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  // progress is written straight to CSS variables each frame; React only hears about chapter changes
  useEffect(() => {
    const video = videoRef.current;
    const root = rootRef.current;
    if (!video || !root) return;
    let raf = 0;
    const paint = () => {
      const time = video.currentTime;
      const total = video.duration || chapters[LAST].end;
      let index = LAST;
      while (index > 0 && time < chapters[index].start) index--;
      const { start, end } = chapters[index];
      root.style.setProperty("--film-p", String(Math.min(1, time / total)));
      root.style.setProperty(
        "--chapter-p",
        String(Math.max(0, Math.min(1, (time - start) / (end - start)))),
      );
      setActive(index);
    };
    const loop = () => {
      paint();
      raf = requestAnimationFrame(loop);
    };
    const onPlay = () => {
      setPlaying(true);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    const onPause = () => {
      setPlaying(false);
      cancelAnimationFrame(raf);
      paint();
    };
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("seeked", paint);
    return () => {
      cancelAnimationFrame(raf);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("seeked", paint);
    };
  }, [chapters, LAST]);

  // keep the active box visible in the horizontally scrolling row (phones) without moving the page
  useEffect(() => {
    const row = listRef.current;
    const tab = row?.children[active];
    if (
      !row ||
      !(tab instanceof HTMLElement) ||
      row.scrollWidth <= row.clientWidth
    )
      return;
    row.scrollTo({
      left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [active]);

  const select = useCallback(
    (index: number) => {
      setActive(index);
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = chapters[index].start + 0.01;
      if (!userPaused.current) video.play().catch(() => undefined);
    },
    [chapters],
  );

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    userPaused.current = !video.paused;
    if (video.paused) video.play().catch(() => undefined);
    else video.pause();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = {
      ArrowRight: active === LAST ? 0 : active + 1,
      ArrowLeft: active === 0 ? LAST : active - 1,
      Home: 0,
      End: LAST,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    const tab = listRef.current?.children[next];
    if (tab instanceof HTMLElement) tab.focus({ preventScroll: true });
  };

  const current = content.chapters[chapters[active].id];

  return (
    <div
      ref={rootRef}
      className={cn(styles.film, className)}
      role="group"
      aria-label={content.label}
      data-chapter={chapters[active].id}
    >
      <div className={styles.stack}>
        <span
          className={styles.behind}
          style={
            nextPoster ? { backgroundImage: `url(${nextPoster})` } : undefined
          }
          aria-hidden="true"
        />
        <div
          className={styles.frame}
          id="usage-film-panel"
          role="tabpanel"
          aria-labelledby={`usage-film-tab-${chapters[active].id}`}
        >
          {files.video ? (
            <>
              <video
                ref={videoRef}
                className={styles.video}
                src={film.src}
                poster={files.poster ? film.poster : undefined}
                muted
                loop
                playsInline
                preload="metadata"
                aria-label={content.videoLabel}
              />
              <button
                type="button"
                className={styles.toggle}
                aria-label={playing ? content.pause : content.play}
                onClick={toggle}
              >
                <svg
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  aria-hidden="true"
                >
                  {playing ? (
                    <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />
                  ) : (
                    <path d="M4.5 2.8v10.4L13 8z" fill="currentColor" />
                  )}
                </svg>
              </button>
              <span className={styles.progress} aria-hidden="true">
                <i />
              </span>
            </>
          ) : (
            <div
              className={styles.pending}
              style={
                files.poster
                  ? { backgroundImage: `url(${film.poster})` }
                  : undefined
              }
            >
              {files.poster ? null : <span>{content.pending}</span>}
            </div>
          )}
          <span className={styles.who}>
            {content.films[film.id]}
            <i>
              {index + 1} / {USAGE_FILMS.length}
            </i>
          </span>
        </div>
        <button
          type="button"
          className={styles.next}
          aria-label={`${content.next}: ${content.films[next.id]}`}
          title={`${content.next}: ${content.films[next.id]}`}
          onClick={onNext}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
              d="M6 3l5 5-5 5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className={styles.caption}>
        <p className={styles.detail}>
          {current.detail}
          {current.source ? <small>{current.source}</small> : null}
        </p>
        <p className={styles.note}>{content.note}</p>
      </div>

      <div
        ref={listRef}
        className={styles.chapters}
        role="tablist"
        aria-label={content.chaptersLabel}
        onKeyDown={onKeyDown}
      >
        {chapters.map((chapter, i) => {
          const on = i === active;
          const item = content.chapters[chapter.id];
          return (
            <button
              key={chapter.id}
              type="button"
              role="tab"
              id={`usage-film-tab-${chapter.id}`}
              aria-selected={on}
              aria-controls="usage-film-panel"
              tabIndex={on ? 0 : -1}
              className={styles.chapter}
              style={
                { "--weight": chapter.end - chapter.start } as CSSProperties
              }
              onClick={() => select(i)}
            >
              <span className={styles.bar} aria-hidden="true">
                {on && files.video ? <i /> : null}
              </span>
              <span className={styles.num} aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className={styles.title}>{item.title}</span>
              <span className={styles.text}>{item.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
