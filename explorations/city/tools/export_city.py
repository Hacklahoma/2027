"""Export the layered city for the site at two sizes (desktop 2400 wide, phones 1536 wide).
Masks come from the 1x cut (layers/*.png + layers.json); colour from the 4x-upscaled sources."""
import sys, json
import cv2, numpy as np

LAY, UP, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
info = json.load(open(f'{LAY}/layers.json'))
W, H = info['size']
SRC = {'near': 'master', 'mid': 'edit-a', 'far': 'edit-b'}
ups = {n: cv2.imread(f'{UP}/{n}-x4.png') for n in ('master', 'edit-a', 'edit-b', 'edit-c')}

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

manifest = {'painter': [W, H], 'layers': {}}
for tag, width in (('', 2400), ('-sm', 1536)):
    s = width / W
    size = (width, round(H * s))
    # the base: edit-c, with edit-b's painting kept around the hall (as in cut_layers_sam.py)
    hall = np.zeros((H, W), np.float32)
    cv2.rectangle(hall, (652, 470), (974, 800), 1, -1)
    hall = cv2.resize(cv2.GaussianBlur(hall, (0, 0), 6), size, interpolation=cv2.INTER_LINEAR)[..., None]
    bc = cv2.resize(ups['edit-c'], size, interpolation=cv2.INTER_AREA).astype(np.float32)
    bb = cv2.resize(ups['edit-b'], size, interpolation=cv2.INTER_AREA).astype(np.float32)
    base = back_left(bc * (1 - hall) + bb * hall, s)
    cv2.imwrite(f'{OUT}/base{tag}.webp', base.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    cv2.imwrite(f'{OUT}/assembled{tag}.webp', cv2.resize(ups['master'], size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82])
    for name, r in info.items():
        if name == 'size': continue
        alpha1 = cv2.imread(f'{LAY}/{name}.png', cv2.IMREAD_UNCHANGED)[..., 3]
        full = np.zeros((H, W), np.uint8); full[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']] = alpha1
        a = cv2.resize(full, size, interpolation=cv2.INTER_LINEAR)
        rgb = cv2.resize(ups[SRC[name.split('-')[0]]], size, interpolation=cv2.INTER_AREA)
        x0, y0 = int(r['x'] * s), int(r['y'] * s)
        x1, y1 = min(size[0], int(np.ceil((r['x'] + r['w']) * s))), min(size[1], int(np.ceil((r['y'] + r['h']) * s)))
        rgba = np.dstack([rgb, a])[y0:y1, x0:x1]
        cv2.imwrite(f'{OUT}/{name}{tag}.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 86])
        if not tag:   # the rectangle each layer covers, in the painter's 1536×1024 pixels
            manifest['layers'][name] = {'x': x0 / s, 'y': y0 / s, 'w': (x1 - x0) / s, 'h': (y1 - y0) / s}
json.dump(manifest, open(f'{OUT}/city-layers.json', 'w'), indent=1)
print(json.dumps(manifest))
