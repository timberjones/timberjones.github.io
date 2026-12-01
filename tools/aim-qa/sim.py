"""Simulated phone shots of the office TV.
TV frames: f1..f5.png (1920x1080 screenshots, office px -> TV px = ((x + 48) * 4, (y + 33) * 4)).
A 75" TV (1.66 m wide); a phone camera with a 65 deg field across its long side, 1280x720, held portrait or landscape,
aimed at a random spot of the office (the crosshair is the picture's centre), from a random distance and angle,
with roll, blur, noise, exposure and JPEG. Writes shots/NNN.png and shots.json (truth per shot).
usage: python sim.py N_CLOSE N_FAR [seed]"""
import sys, json, math, os
import numpy as np, cv2

here = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
frames = [cv2.imread(os.path.join(here, f'f{i}.png')) for i in range(1, 6)]
TVW, PX = 1.66, 1.66 / 1920
OXS, OYS, SC = 48, 33, 4
os.makedirs(os.path.join(here, 'shots'), exist_ok=True)

def rot(axis, a):
    c, s = math.cos(a), math.sin(a)
    if axis == 'z': return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

def shot(k, dist_rng, tag):
    fi = int(rng.integers(len(frames))); tv = frames[fi]
    portrait = rng.random() < 0.6
    Wc, Hc = (720, 1280) if portrait else (1280, 720)
    f = 640 / math.tan(math.radians(32.5))
    # the spot aimed at: anywhere in the office (office px), as a 3D point on the TV (metres, y down, TV centre 0)
    ox, oy = rng.uniform(4, 380), rng.uniform(-14, 220)
    u, v = (ox + OXS) * SC, (oy + OYS) * SC
    A = np.array([(u - 960) * PX, (v - 540) * PX, 0.0])
    dist = rng.uniform(*dist_rng)
    yaw, pitch = math.radians(rng.uniform(-25, 25)), math.radians(rng.uniform(-22, 12))   # people mostly below the TV
    C = A + dist * np.array([math.sin(yaw) * math.cos(pitch), -math.sin(pitch), -math.cos(yaw) * math.cos(pitch)])
    z = (A - C) / np.linalg.norm(A - C)
    x = np.cross(np.array([0, 1.0, 0]), z); x /= np.linalg.norm(x)
    y = np.cross(z, x)
    R = np.stack([x, y, z])
    R = rot('z', math.radians(rng.normal(0, 5))) @ R   # hand roll
    def proj(P):
        q = R @ (P - C); return [f * q[0] / q[2] + Wc / 2, f * q[1] / q[2] + Hc / 2]
    # TV image (with a black bezel) -> picture
    bez = 24
    src = np.float32([[-bez, -bez], [1920 + bez, -bez], [1920 + bez, 1080 + bez], [-bez, 1080 + bez]])
    dst = np.float32([proj(np.array([(a - 960) * PX, (b - 540) * PX, 0.0])) for a, b in src])
    M = cv2.getPerspectiveTransform(src, dst)
    tvb = cv2.copyMakeBorder(tv, bez, bez, bez, bez, cv2.BORDER_CONSTANT, value=(12, 12, 14))
    Mb = M @ np.array([[1, 0, -bez], [0, 1, -bez], [0, 0, 1.0]])
    ss = 2   # warp at 2x, then shrink (no aliasing)
    S = np.diag([ss, ss, 1.0])
    wall = np.array([rng.uniform(90, 170)] * 3) * np.array([1, rng.uniform(0.93, 1.0), rng.uniform(0.85, 1.0)])
    big = cv2.warpPerspective(tvb, S @ Mb, (Wc * ss, Hc * ss), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=tuple(float(c) for c in wall))
    img = cv2.resize(big, (Wc, Hc), interpolation=cv2.INTER_AREA).astype(np.float32)
    # camera: blur (focus / shake), exposure, white balance, glare, noise, JPEG
    sig = rng.uniform(0.4, 1.6)
    img = cv2.GaussianBlur(img, (0, 0), sig)
    if rng.random() < 0.25:   # a bit of motion
        L = int(rng.integers(3, 8)); kern = np.zeros((L, L), np.float32); kern[L // 2, :] = 1 / L
        kern = cv2.warpAffine(kern, cv2.getRotationMatrix2D((L / 2, L / 2), rng.uniform(0, 180), 1), (L, L)); kern /= kern.sum()
        img = cv2.filter2D(img, -1, kern)
    img = img * rng.uniform(0.65, 1.15) * np.array([rng.uniform(0.9, 1.1), 1, rng.uniform(0.9, 1.1)]) + rng.uniform(-15, 15)
    if rng.random() < 0.4:   # glare: a soft bright patch
        gx, gy, gr = rng.uniform(0, Wc), rng.uniform(0, Hc), rng.uniform(150, 500)
        yy, xx = np.mgrid[0:Hc, 0:Wc]
        img += (rng.uniform(20, 70) * np.exp(-((xx - gx) ** 2 + (yy - gy) ** 2) / (2 * gr * gr)))[..., None]
    img = 255 * np.clip(img / 255, 0, 1) ** rng.uniform(0.8, 1.25)
    img += rng.normal(0, rng.uniform(1.5, 5), img.shape)
    img = np.clip(img, 0, 255).astype(np.uint8)
    ok, enc = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, int(rng.integers(55, 90))])
    img = cv2.imdecode(enc, cv2.IMREAD_COLOR)
    name = f'{k:04d}.png'
    cv2.imwrite(os.path.join(here, 'shots', name), img)
    # how much of the TV's width shows in the picture
    tl, tr = proj(np.array([-960 * PX, 0, 0.0])), proj(np.array([960 * PX, 0, 0.0]))
    T = M @ np.array([[SC, 0, OXS * SC], [0, SC, OYS * SC], [0, 0, 1.0]])   # office px -> picture px
    T = T / T[2, 2]
    return dict(file=name, Hop=[float(v) for v in T.flatten()], tag=tag, night=fi == 4, ox=ox, oy=oy, dist=round(dist, 2), w=Wc, h=Hc, tvFrac=round(math.hypot(tr[0] - tl[0], tr[1] - tl[1]) / Wc, 2))

nc, nf = int(sys.argv[1]), int(sys.argv[2])
out = [shot(i, (0.45, 1.3), 'close') for i in range(nc)] + [shot(nc + i, (1.4, 2.6), "far") for i in range(nf)]
json.dump(out, open(os.path.join(here, 'shots.json'), 'w'), indent=0)
print(len(out), 'shots')
