#!/usr/bin/env python3
"""
Sound audit. Usage: python3 tools/sound-audit.py [sheet.png]     (needs ffmpeg, numpy, scipy, matplotlib)
Measures every recorded drum and band note at the volume the game plays it, flags what is too loud, harsh or uneven,
and draws a sheet of spectrograms. Sounds made in code (street.ts, drums.ts, sound.ts) and the radio's songs are not in it.
"""
import glob, os, re, subprocess, sys
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'packages', 'battle', 'src')
SR = 48000
SOFT = 0.6  # how loud a plain hit is played (LOUD in lesson.ts)
PHONE = signal.butter(2, 400, 'high', fs=SR, output='sos')  # roughly what a phone speaker leaves
SHELF = ([1.53512485958697, -2.69169619940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585])
LOWCUT = ([1, -2, 1], [1, -1.99004745483398, 0.99007225036621])


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def loudness(x, window):
    """The loudest `window` seconds, weighted like the ear (ITU-R BS.1770)."""
    n = int(SR * window)
    k = signal.lfilter(*LOWCUT, signal.lfilter(*SHELF, np.concatenate([x, np.zeros(n)]))) ** 2
    c = np.concatenate([[0], np.cumsum(k)])
    return -0.691 + 10 * np.log10(max((c[n:] - c[:-n]).max() / n, 1e-12))


def sharpness(x):
    """Share of the energy above 2 kHz, in %."""
    p = np.abs(np.fft.rfft(x)) ** 2
    return 100 * p[np.fft.rfftfreq(len(x), 1 / SR) >= 2000].sum() / p.sum()


text = open(os.path.join(ROOT, 'band.ts')).read().split('const LEVEL')[1].split('};')[0]
level = {v: float(g) for v, g in re.findall(r'(\w+): ([\d.]+)', text)}
rows, groups = [], {}
for path in sorted(glob.glob(os.path.join(ROOT, 'samples', '*.flac'))):
    name = os.path.basename(path)[:-5]
    x, voice = decode(path), name.split('-')[0]
    band = voice in level
    x = x * (level[voice] if band else SOFT if '-soft-' in name else 1)
    loud = loudness(x, 0.25 if band else 0.1)
    group = voice if band else name[:-2]
    groups.setdefault(group, []).append(loud)
    rows.append((name, group, band, x, loud, loudness(signal.sosfilt(PHONE, x), 0.25 if band else 0.1), sharpness(x)))

print(f"{'sound':24}{'loud':>7}{'phone':>7}{'sharp%':>8}  flags")
for name, group, band, x, loud, phone, sharp in rows:
    flags = []
    if not band and loud > -14.5: flags.append('loud')
    if sharp > 45: flags.append('harsh')
    if abs(loud - np.mean(groups[group])) > 1.5: flags.append('uneven')
    if '-low-' in name:
        right = next(r[5] for r in rows if r[0] == name.replace('-low-', '-high-'))
        if right - phone > 9: flags.append('left drum lost on a phone')
    print(f'{name:24}{loud:7.1f}{phone:7.1f}{sharp:8.0f}  {", ".join(flags)}')

if len(sys.argv) > 1:
    cols = 10
    fig, axes = plt.subplots(-(-len(rows) // cols), cols, figsize=(20, 14))
    for ax in axes.flat: ax.axis('off')
    for ax, (name, _, _, x, *_) in zip(axes.flat, rows):
        f, t, z = signal.spectrogram(x, SR, nperseg=1024, noverlap=768)
        ax.pcolormesh(t, f[1:], 10 * np.log10(z[1:] + 1e-13), vmin=-105, vmax=-40, cmap='inferno', rasterized=True)
        ax.set(yscale='log', ylim=(60, 16000), xlim=(0, 0.6))
        ax.set_title(name, fontsize=8)
    fig.tight_layout()
    fig.savefig(sys.argv[1], dpi=80)
