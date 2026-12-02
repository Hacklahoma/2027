"""Cut the city into whole buildings with Segment Anything, stacked so the finished city is the master.

Sources (one ChatGPT chat): master → edit-a (nearest pair removed) → edit-b (middle pair removed)
→ edit-c (all buildings removed).

1. Each building is traced as a whole object (Segment Anything, prompted with a box around it) in the image
   where it stands complete and in front: the nearest pair in the master, the middle pair in edit-a,
   the farthest pair in edit-b.
2. They stack on the base, far to near. The base is edit-c with edit-b's painting kept around the hall
   (its wings and the small hazy buildings beside it, which edit-c also took away).
3. Wherever the stack still differs from the master (a later edit painted a building a little differently,
   or a sliver no box covered), the master's pixels are added to the nearest pair on that side, so the
   finished city is the master.

usage: python cut_layers_sam.py <layers dir> <sam checkpoint> <out dir>
needs: torch, segment-anything, opencv-python-headless (Python 3.12; see HANDOFF.md)"""
import sys, json
import cv2, numpy as np, torch
from segment_anything import sam_model_registry, SamPredictor

L, CKPT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
img = {n: cv2.imread(f'{L}/{n}.webp') for n in ('master', 'edit-a', 'edit-b', 'edit-c')}
H, W = img['master'].shape[:2]
CX, VP, FOOT = 795, (795, 740), 0.2

# boxes around each building, in the image where it's whole (painter's pixels: x0, y0, x1, y1)
BUILDINGS = {
    'near-left':  ('master', [(0, 0, 302, 892)]),
    'near-right': ('master', [(1286, 0, 1536, 896), (1234, 70, 1308, 840)]),   # the building, and its lighthouse turret
    'mid-left':   ('edit-a', [(270, 222, 540, 846)]),
    'mid-right':  ('edit-a', [(1048, 282, 1338, 852)]),
    'far-left':   ('edit-b', [(448, 504, 652, 836)]),
    'far-right':  ('edit-b', [(940, 540, 1106, 806)]),
}

def back_left(base, s=1.0):
    """The painting's back-left corner is nearly empty haze (the back-right has a hazy building): give it
    one, the back-right building mirrored about the centre line, a little smaller, lower and dimmer, so it
    reads as its own building a little further back. Coordinates in painter pixels × s."""
    x0, x1, y0, y1 = [round(v * s) for v in (884, 978, 520, 760)]
    patch = base[y0:y1, x0:x1][:, ::-1] * 0.94
    k = 0.94
    ph, pw = round((y1 - y0) * k), round((x1 - x0) * k)
    patch = cv2.resize(patch, (pw, ph), interpolation=cv2.INTER_AREA)
    dx = round(1590 * s) - x1 + round((x1 - x0) * (1 - k) / 2)
    dy = y1 - ph + round(6 * s)
    m = np.zeros((ph, pw), np.float32); e = max(2, round(6 * s)); m[e:-e, e:-e] = 1
    m = cv2.GaussianBlur(m, (0, 0), 6 * s)
    m *= np.clip(np.arange(pw)[::-1] / (18 * s), 0, 1)[None, :]       # soft towards the hall, whose edge stays as painted
    reg = base[dy:dy + ph, dx:dx + pw]
    base[dy:dy + ph, dx:dx + pw] = patch * m[..., None] + reg * (1 - m[..., None])
    return base

dev = 'cpu'   # fast enough for six buildings; Apple's GPU backend crashed here
sam = sam_model_registry['vit_b'](checkpoint=CKPT).to(dev)
pred = SamPredictor(sam)

def trace(src, boxes):
    pred.set_image(cv2.cvtColor(img[src], cv2.COLOR_BGR2RGB))
    out = np.zeros((H, W), bool)
    for box in boxes:
        masks, scores, _ = pred.predict(box=np.array(box), multimask_output=True)
        # the most confident of the masks that fill a good part of the box (the whole building, not a window)
        bx = (box[2] - box[0]) * (box[3] - box[1])
        ok = [i for i in range(len(masks)) if masks[i].sum() > 0.25 * bx] or list(range(len(masks)))
        best = max(ok, key=lambda i: scores[i])
        m = masks[best].copy()
        x0, y0, x1, y1 = box
        clip = np.zeros_like(m); clip[max(0, y0 - 4):y1 + 4, max(0, x0 - 4):x1 + 4] = True
        out |= m & clip
    # nothing below the line the buildings stand on
    yy, xx = np.mgrid[0:H, 0:W]
    out &= yy <= VP[1] + np.abs(xx - VP[0]) * FOOT + 18
    k = cv2.morphologyEx(out.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    # solid inside its outline: the tracing can read lantern glass or a window pane as a hole in the
    # building, and none of these buildings has a real opening you could see through
    pad = cv2.copyMakeBorder(k * 255, 1, 1, 1, 1, cv2.BORDER_CONSTANT, 0)
    ff = np.zeros((H + 4, W + 4), np.uint8)
    cv2.floodFill(pad, ff, (0, 0), 128)
    return (pad[1:-1, 1:-1] != 128).astype(np.uint8)

def soft(mask):
    a = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 0.9)
    return np.clip(a * 1.25, 0, 1)

f32 = {n: v.astype(np.float32) for n, v in img.items()}
hall = np.zeros((H, W), np.float32)
cv2.rectangle(hall, (652, 470), (974, 800), 1, -1)
hall = cv2.GaussianBlur(hall, (0, 0), 6)[..., None]
base = f32['edit-c'] * (1 - hall) + f32['edit-b'] * hall
base = back_left(base)

# things that hang off a building past its wall, which the outline tracing stops short of (painter's pixels):
# they're part of that building, so they come in with it
EXTRA = {
    'near-left': [[(222, 452), (292, 466), (302, 498), (302, 550), (272, 578), (258, 600), (240, 578), (205, 550), (205, 498)]],   # its big lantern
    'near-right': [[(1276, 510), (1364, 510), (1364, 568), (1338, 568), (1338, 612), (1320, 642), (1298, 642), (1278, 612), (1272, 580)]],   # its lantern and bracket (the glass read as a hole)
}

layers = {}
stack = base.copy()
for name in ('far-left', 'far-right', 'mid-left', 'mid-right', 'near-left', 'near-right'):
    src, boxes = BUILDINGS[name]
    k = trace(src, boxes)
    for poly in EXTRA.get(name, []):
        cv2.fillPoly(k, [np.array(poly, np.int32)], 1)
    a = soft(k)
    layers[name] = [f32[src].copy(), a]
    stack = f32[src] * a[..., None] + stack * (1 - a[..., None])
    print(name, 'traced', int((a > 0.5).sum()), 'px')

# whatever still differs from the master goes back in, from the master, with the nearest pair on that side
d = np.abs(cv2.GaussianBlur(stack, (0, 0), 1.5) - cv2.GaussianBlur(f32['master'], (0, 0), 1.5)).max(-1)
left = (d > 28).astype(np.uint8)
yy, xx = np.mgrid[0:H, 0:W]
left &= (yy <= VP[1] + np.abs(xx - VP[0]) * FOOT + 18).astype(np.uint8)
left = cv2.morphologyEx(left, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
left = cv2.morphologyEx(left, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(left, 8)
fix = np.zeros((H, W), np.uint8)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] >= 120: fix[lab == i] = 1
fa = soft(fix)
print('restored from the master:', int(fix.sum()), 'px')
for side, sl in (('left', slice(0, CX)), ('right', slice(CX, W))):
    name = f'near-{side}'
    src, a = layers[name]
    # only where it touches the nearest building's own edges: those come in with it; scraps elsewhere
    # (a lantern a later edit repainted a little differently) would drift across the buildings behind
    reach = cv2.dilate((a > 0.5).astype(np.uint8), np.ones((25, 25), np.uint8)).astype(np.float32)
    fs = np.zeros_like(fa); fs[:, sl] = (fa * reach)[:, sl]
    # the near layer is from the master already: just widen its alpha where the fix is
    layers[name][1] = np.maximum(a, fs)
stack = base.copy()
for name in ('far-left', 'far-right', 'mid-left', 'mid-right', 'near-left', 'near-right'):
    src, a = layers[name]
    stack = src * a[..., None] + stack * (1 - a[..., None])

info = {'size': [W, H]}
for name, (src, a) in layers.items():
    ys, xs = np.nonzero(a > 0.01)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgba = np.dstack([src, a * 255]).clip(0, 255).astype(np.uint8)[y0:y1, x0:x1]
    cv2.imwrite(f'{OUT}/{name}.png', rgba)
    info[name] = {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)}
cv2.imwrite(f'{OUT}/base.png', base.clip(0, 255).astype(np.uint8))
cv2.imwrite(f'{OUT}/assembled.png', stack.clip(0, 255).astype(np.uint8))
json.dump(info, open(f'{OUT}/layers.json', 'w'), indent=1)
res = np.abs(cv2.GaussianBlur(stack, (0, 0), 1.5) - cv2.GaussianBlur(f32['master'], (0, 0), 1.5)).max(-1)
print('stack vs master: mean %.2f, pixels off by >30: %d' % (res.mean(), int((res > 30).sum())))
