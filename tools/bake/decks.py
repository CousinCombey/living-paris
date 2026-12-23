"""Real bridge heights, for a city whose recipe writes <G>/decks.pkl: {'road': [LineString Z], 'rail': [LineString Z]} in the
local frame. Without the file every answer is None and the caller keeps its own guess.   Self-check: python tools/bake/decks.py"""
import os, pickle, numpy as np, shapely
from scipy import ndimage

class Decks:
    def __init__(self, path):
        self.lines = {k: np.array(v, object) for k, v in pickle.load(open(path, 'rb')).items()} if os.path.exists(path) else {}
        self.tree = {k: shapely.STRtree(v) for k, v in self.lines.items()}
    def at(self, kind, xy, reach=9):
        """Deck altitude at each point, nan where none is within reach."""
        z = np.full(len(xy), np.nan)
        if kind not in self.tree: return z
        pts = shapely.points(np.asarray(xy)[:, :2]); i, k = self.tree[kind].query_nearest(pts, max_distance=reach, all_matches=False)
        g = self.lines[kind][k]; z[i] = shapely.get_z(shapely.line_interpolate_point(g, shapely.line_locate_point(shapely.force_2d(g), pts[i])))
        return z
    def along(self, kind, xy, need=.6):
        """The same for a line of points: gaps filled, one-off jumps onto a crossing deck removed. None when too little of it is known."""
        z = self.at(kind, xy); ok = np.isfinite(z)
        if not len(z) or ok.mean() < need: return None
        i = np.arange(len(z)); return ndimage.median_filter(np.interp(i, i[ok], z[ok]), 5 if len(z) > 6 else 1, mode='nearest')

if __name__ == '__main__':
    import tempfile
    f = tempfile.mktemp(); pickle.dump({'rail': [shapely.LineString([(0, 0, 40), (100, 0, 50)]), shapely.LineString([(50, -20, 90), (50, 20, 90)])]}, open(f, 'wb')); d = Decks(f); os.remove(f)
    p = np.array([(x, 1.) for x in range(0, 101, 5)]); z = d.along('rail', p)
    assert abs(z[2] - 41) < .6 and abs(z[-1] - 50) < .6 and z.max() < 51, z          # the crossing deck at 90 m is ignored
    assert d.along('road', p) is None and d.along('rail', p + 500) is None and Decks('/nowhere').along('rail', p) is None
    print('decks ok')
