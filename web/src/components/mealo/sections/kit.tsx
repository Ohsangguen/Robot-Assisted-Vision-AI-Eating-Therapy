import type { AnchorHTMLAttributes, CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { SHOT, type Shot } from "@/content/shots";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "../ui/icons";
import { RobotArt, type RobotEyes } from "../ui/RobotArt";
import { LoopVideo } from "./LoopVideo";
import styles from "./kit.module.css";

export type LinkRef = { label: string; href: string };

export type VideoRef = { src: string; poster: string };

/** What a robot slot shows: a real image when `img` is set, otherwise the drawing with these eyes and light-bar colours. */
export type RobotLook = { eyes?: RobotEyes; eyeColor?: string; led?: [string, string]; img?: Shot };

type SmartLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children: ReactNode;
};

/** next/link for routes and hashes, a plain new-tab anchor for absolute URLs. */
export function SmartLink({ href, children, ...rest }: SmartLinkProps) {
  if (/^(https?:|mailto:)/.test(href)) {
    const external = href.startsWith("http");
    return (
      <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} {...rest}>
      {children}
    </Link>
  );
}

type PillLinkProps = {
  link: LinkRef;
  bg?: string;
  fg?: string;
  glass?: boolean;
  arrow?: boolean;
  className?: string;
};

export function PillLink({ link, bg, fg, glass, arrow, className }: PillLinkProps) {
  const style = {
    ...(bg ? { "--pill-bg": bg } : {}),
    ...(fg ? { "--pill-fg": fg } : {}),
  } as CSSProperties;
  return (
    <SmartLink href={link.href} className={cn("mealo-pill", glass && "mealo-pill--glass", className)} style={style}>
      <span>{link.label}</span>
      {arrow ? <ArrowRightIcon size={16} /> : null}
    </SmartLink>
  );
}

type ShotImgProps = { shot: Shot; className?: string; alt?: string; eager?: boolean };

/** A real image with intrinsic size (no layout shift). `data-shot` tells slot CSS whether it is a cut-out or a framed photo. */
export function ShotImg({ shot, className, alt = "", eager }: ShotImgProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={shot.src}
      width={shot.w}
      height={shot.h}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      data-shot={shot.photo ? "photo" : "cut"}
      className={cn(styles.shot, className)}
    />
  );
}

type RobotProps = { look?: RobotLook; className?: string; shadow?: boolean; eager?: boolean };

/** The robot sized by CSS (set a width on `className`); height follows. A real image when the look has one, else the drawing. */
export function Robot({ look, className, shadow, eager }: RobotProps) {
  if (look?.img) return <ShotImg shot={look.img} eager={eager} className={cn(styles.robot, className)} />;
  const { eyes, eyeColor, led } = look ?? {};
  return <RobotArt eyes={eyes} eyeColor={eyeColor} led={led} shadow={shadow} className={cn(styles.robot, className)} />;
}

/**
 * The phone on its own (a render of the confirmed model, straight on) with a looping clip of the face playing on its screen.
 * The clip must be 844:390 (VIDEO.faceMeal / VIDEO.faceChew). Set a width on `className`.
 */
export function PhoneClip({ video, className }: { video: VideoRef; className?: string }) {
  return (
    <span className={cn(styles.phone, className)} data-shot="phone" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SHOT.phone.src} width={SHOT.phone.w} height={SHOT.phone.h} alt="" loading="lazy" decoding="async" draggable={false} className={styles.phoneBody} />
      <span className={styles.phoneScreen}>
        <LoopVideo src={video.src} poster={video.poster} className={styles.clip} />
      </span>
    </span>
  );
}
