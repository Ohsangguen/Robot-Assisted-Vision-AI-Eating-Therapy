"""
Teeth mesh view for screen 1: upper teeth fixed, lower teeth + tongue rotating about the jaw joint by the estimated opening.

Mesh: assets/jaw_mesh.json = the SOMA teeth/tongue meshes taken from the offline viewer (01_.../viewer/jaw_viewer_data.json),
      units cm, y up, z forward, 'jaw' = joint position. It is a generic model, not this person's teeth.
Angle: phi = opening_mm * RAD_PER_MM (the same ratio the offline viewer's data has: median phi/disp = 0.0130 rad/mm), soft-limited at 35 deg.
       The opening comes from landmarks (θ), so the view shows the estimate, not a measurement of the joint.
Drawing: the meshes are dense (15k vertices over ~200 px), so vertices are splatted far-to-near with Lambert shading instead of
         rasterising 30k triangles per frame (~1 ms).
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np

MESH_PATH = Path(__file__).resolve().parent / 'assets' / 'jaw_mesh.json'
RAD_PER_MM = 0.0130
PHI_MAX = math.radians(35.0)
C_TOOTH = np.array([214, 234, 242], np.float32)      # BGR
C_TONGUE = np.array([126, 131, 201], np.float32)


def _normals(v, f):
    n = np.zeros_like(v)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)


class TeethView:
    def __init__(self, width: int = 240, height: int = 200, view_yaw_deg: float = -38.0, view_pitch_deg: float = 8.0, bg=(32, 32, 38)):
        D = json.loads(MESH_PATH.read_text(encoding='utf-8'))
        self.W, self.H, self.bg = width, height, np.array(bg, np.uint8)
        self.J = np.array(D['jaw'], np.float32); self.sgn = float(D.get('sgn', 1.0))
        load = lambda k: (np.array(D[k]['v'], np.float32).reshape(-1, 3) / 100.0, np.array(D[k]['f'], np.int32).reshape(-1, 3))
        def dense(k):                                              # vertices + face centres, so the splats leave no holes
            v, f = load(k); n = _normals(v, f)
            return np.vstack([v, v[f].mean(1)]), np.vstack([n, n[f].mean(1)])
        (self.vt, self.nt), (self.vb, self.nb), (self.vg, self.ng) = dense('top'), dense('bottom'), dense('tongue')
        a, b = math.radians(view_yaw_deg), math.radians(view_pitch_deg)
        Ry = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]], np.float32)
        Rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]], np.float32)
        self.V = Rx @ Ry                                             # world -> view (x right, y up, z toward the viewer)
        self.light = np.array([0.35, 0.55, 0.76], np.float32); self.light /= np.linalg.norm(self.light)
        allv = np.vstack([self.vt, self._rot(self.vb, PHI_MAX * 0.6)]) @ self.V.T
        lo, hi = allv[:, :2].min(0), allv[:, :2].max(0)
        self.k = min((width - 16) / (hi[0] - lo[0]), (height - 16) / (hi[1] - lo[1]))
        self.c = (lo + hi) / 2
        self._cache = {k: self._render(math.radians(k / 2.0)) for k in range(0, int(math.degrees(PHI_MAX) * 2) + 1)}   # all 71 angles up front (a few s)

    def _rot(self, v, phi, normals=False):
        c, s = math.cos(phi * self.sgn), math.sin(phi * self.sgn)
        d = v if normals else v - self.J
        out = np.empty_like(v)
        out[:, 0] = d[:, 0]; out[:, 1] = c * d[:, 1] - s * d[:, 2]; out[:, 2] = s * d[:, 1] + c * d[:, 2]
        return out if normals else out + self.J

    @staticmethod
    def phi_from_opening(opening_mm) -> float:
        if opening_mm is None or not np.isfinite(opening_mm):
            return 0.0
        return PHI_MAX * math.tanh(max(0.0, float(opening_mm)) * RAD_PER_MM / PHI_MAX)

    def render(self, opening_mm) -> np.ndarray:
        """Cached per 0.5 degree (71 images at most): a fresh render of the dense point set costs tens of ms, a cache hit nothing."""
        key = int(round(math.degrees(self.phi_from_opening(opening_mm)) * 2))
        if not hasattr(self, '_cache'):
            self._cache = {}
        if key not in self._cache:
            self._cache[key] = self._render(math.radians(key / 2.0))
        return self._cache[key]

    def _render(self, phi) -> np.ndarray:
        parts = [(self.vt, self.nt, C_TOOTH), (self._rot(self.vb, phi), self._rot(self.nb, phi, True), C_TOOTH),
                 (self._rot(self.vg, phi), self._rot(self.ng, phi, True), C_TONGUE)]
        P = np.vstack([p for p, _, _ in parts]) @ self.V.T
        N = np.vstack([n for _, n, _ in parts]) @ self.V.T
        col = np.vstack([np.repeat(c[None], len(p), 0) for p, _, c in parts])
        shade = 0.42 + 0.58 * np.clip(np.abs(N @ self.light), 0, 1)
        col = (col * shade[:, None]).astype(np.uint8)
        x = ((P[:, 0] - self.c[0]) * self.k + self.W / 2).astype(np.int32)
        y = (self.H / 2 - (P[:, 1] - self.c[1]) * self.k).astype(np.int32)
        order = np.argsort(P[:, 2])                                  # far first: later (nearer) writes win
        x, y, col = x[order], y[order], col[order]
        img = np.empty((self.H, self.W, 3), np.uint8); img[:] = self.bg
        for dx, dy in ((-1, 0), (0, -1), (1, 1), (1, 0), (0, 1), (0, 0)):
            xx, yy = x + dx, y + dy
            m = (xx >= 0) & (xx < self.W) & (yy >= 0) & (yy < self.H)
            img[yy[m], xx[m]] = col[m]
        return img
