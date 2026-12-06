import { SKELETON_H, SKELETON_W, STILL_POSE, SkeletonFigure } from "./SkeletonFigure";

export { SkeletonLive } from "./SkeletonLive";
export { SKELETON_H, SKELETON_W, SkeletonFigure, type SkeletonPose } from "./SkeletonFigure";

export const SKELETON_LABEL = "스켈레톤 예시 그림: 얼굴 윤곽과 상체 관절을 선으로 이은 모습";

/** 멈춘 스켈레톤(원본 drawStill). 예시 도형이며 어두운 바탕 위에 올려 쓴다. */
export function SkeletonStill({ width, height, className }: { width?: number; height?: number; className?: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${SKELETON_W} ${SKELETON_H}`}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={SKELETON_LABEL}
    >
      <SkeletonFigure {...STILL_POSE} />
    </svg>
  );
}
