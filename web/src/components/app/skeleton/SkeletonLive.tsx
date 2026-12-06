"use client";

import { useEffect, useState } from "react";
import { SKELETON_H, SKELETON_W, STILL_POSE, SkeletonFigure, type SkeletonPose } from "./SkeletonFigure";

const LABEL = "스켈레톤 예시 그림: 얼굴 윤곽과 상체 관절을 선으로 이은 모습";

/** 움직이는 스켈레톤. `getPose` 를 화면 주사마다 읽어 그린다(턱 벌림·손 올림). */
export function SkeletonLive({ getPose, className }: { getPose: () => SkeletonPose; className?: string }) {
  const [pose, setPose] = useState<SkeletonPose>({ ...STILL_POSE, jaw: 0, arm: 0 });

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const loop = (now: number) => {
      const p = getPose();
      const bob = calm ? 0 : Math.sin(now / 900) * 1.5;
      setPose((prev) => {
        const next = { jaw: Math.round(p.jaw * 50) / 50, arm: Math.round(p.arm * 50) / 50, bob: Math.round(bob * 4) / 4 };
        return prev.jaw === next.jaw && prev.arm === next.arm && prev.bob === next.bob ? prev : next;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getPose]);

  return (
    <svg className={className} viewBox={`0 0 ${SKELETON_W} ${SKELETON_H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={LABEL}>
      <SkeletonFigure {...pose} />
    </svg>
  );
}
