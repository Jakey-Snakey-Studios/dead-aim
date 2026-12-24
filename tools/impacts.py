"""0.27.0 bullet impacts, layered from recordings in Jacob's Game Assets library (nothing synthesised). python tools/impacts.py "<Game Assets>/Audio"
Each take is a hard front, a body and a tail from different recordings, lined up on their loudest attack, then brought to one loudness."""
import subprocess, sys, numpy as np
A = sys.argv[1].rstrip('/') + '/'; SR = 44100; I = A + 'Impacts and Destruction/'
SRC = dict(bimp=I + 'Freesound CC0/bullet-impacts_pushkin_144444.mp3', punch=I + '344 Audio - Cinematic Fight Vol. 1/FGHTImpt_4 x Punch, Body 02_344 Audio_Cinematic Fight Vol 1.wav',
  axe=A + 'Weapons/Justsoundeffects - Melee Weapons/WEAPAxe_Long Two-Handed Axe Flesh Hit_JSE_MW.wav', stick=A + 'Weapons/344 Audio - Historical Weapons Vol. 2/WEAPBlnt_Spear And Stick Impact, Wooden MKH 2_344 Audio_Medieval Weapons Vol 2.wav',
  crash=I + 'DavidDumais - Explosion SFX Pack/WOODCrsh_Designed Wood Crash And Debris 13_DDUMAIS_NONE.wav', rock=I + 'BluezoneCorp - Stone Impact/Bluezone_BC0297_stone_impact_041.wav',
  iron=I + 'Pole Position - The Metal Hit Sweeteners Library/Iron - Thick - HIT - Hammer.wav', barrel=I + 'Pole Position - The Metal Hit Sweeteners Library/Oil Barrel - HIT - Hammer - Take 2.wav')

def rd(p):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-t', '60', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)

S = {k: rd(p) for k, p in SRC.items()}

def cut(k, t, n, rate=1, hp=0, lp=0):
    """n seconds from the attack near t, starting 4 ms before its first strong sample; rate changes the pitch; hp and lp are filters in Hz"""
    x = S[k]; a = max(0, int((t - 0.03) * SR)); w = np.abs(x[a:a + int(0.12 * SR)]); on = a + int(np.argmax(w > w.max() * 0.35)); a = max(0, on - int(0.004 * SR))
    y = x[a:a + int((n * rate + 0.02) * SR)]; y = np.interp(np.arange(int(n * SR)) * rate, np.arange(len(y)), y, right=0)
    F = np.fft.rfft(y); f = np.fft.rfftfreq(len(y), 1 / SR)
    if hp: F *= 1 / np.sqrt(1 + (hp / np.maximum(f, 1)) ** 4)
    if lp: F *= 1 / np.sqrt(1 + (f / lp) ** 4)
    y = np.fft.irfft(F, len(y)); y = y / np.abs(y).max(); m = min(len(y), int(0.06 * SR)); y[-m:] *= np.linspace(1, 0, m) ** 2; y[:44] *= np.linspace(0, 1, 44); return y

def mix(name, n, *layers):
    o = np.zeros(int(n * SR))
    for y, g, d in layers:
        a = int(d * SR); m = min(len(y), len(o) - a); o[a:a + m] += y[:m] * g
    o = np.tanh(o * 1.25); w = o[:int(0.15 * SR)]; o *= 0.24 / np.sqrt((w ** 2).mean())
    o = np.where(np.abs(o) > 0.6, np.sign(o) * (0.6 + 0.29 * np.tanh((np.abs(o) - 0.6) / 0.29)), o)
    m = int(0.05 * SR); o[-m:] *= np.linspace(1, 0, m)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '112k', f'sfx/{name}.mp3'], input=o.astype(np.float32).tobytes(), check=True)
    F = np.abs(np.fft.rfft(o)) ** 2; f = np.fft.rfftfreq(len(o), 1 / SR)
    print(f'{name} {n:.2f}s peak {np.abs(o).max():.2f} rms150 {np.sqrt((o[:int(.15 * SR)] ** 2).mean()):.2f} centroid {(F * f).sum() / F.sum():.0f} low {F[f < 200].sum() / F.sum():.2f}')

AXE, PUN, STK = [0.03, 2.45, 4.84, 7.25, 9.65], [1.16, 2.19, 3.20], [2.57, 3.46, 4.38, 7.08, 8.59]
BI, IR, BA = [0.70, 1.19, 1.69, 2.55, 0.03], [1.80, 3.59, 5.35, 10.33], [2.15, 4.57, 11.17, 15.44]
for i in range(5): mix(f'bbody{i + 1}', 0.36, (cut('axe', AXE[i], 0.34, 1.0 + 0.05 * (i % 3), 160), 0.8, 0), (cut('punch', PUN[i % 3], 0.2, 1.5 - 0.1 * (i % 2), 0, 900), 0.6, 0), (cut('bimp', BI[(i + 2) % 5], 0.05, 0.6, 0, 3500), 0.35, 0))
for i in range(4): mix(f'bhead{i + 1}', 0.46, (cut('stick', STK[i], 0.09, 1.7, 500), 0.8, 0), (cut('bimp', BI[i], 0.05, 0.8), 0.4, 0), (cut('axe', AXE[(i + 1) % 5], 0.42, 1.25, 250), 0.85, 0.012), (cut('punch', PUN[i % 3], 0.18, 1.6, 0, 700), 0.45, 0.004))
for i in range(4): mix(f'bwood{i + 1}', 0.38, (cut('stick', STK[i], 0.16, 0.9), 1, 0), (cut('stick', STK[(i + 2) % 5], 0.14, 0.62, 0, 1200), 0.5, 0.003), (cut('bimp', BI[i], 0.05, 0.6, 0, 2500), 0.18, 0), (cut('crash', 0.03, 0.36, 1.1 + 0.1 * i, 300, 5000), 0.3, 0.012))
for i in range(5): mix(f'bstone{i + 1}', 0.34, (cut('bimp', BI[i], 0.13, 0.85), 0.9, 0), (cut('rock', [0.11, 0.30, 0.48][i % 3], 0.3, 1 + 0.08 * i), 0.3, 0.03), (cut('punch', PUN[i % 3], 0.12, 1.8, 0, 600), 0.35, 0))
for i in range(4): mix(f'bmetal{i + 1}', 0.4, (cut('iron', IR[i], 0.3, 1 + 0.06 * i), 0.6, 0), (cut('barrel', BA[i], 0.38, 1.25 + 0.08 * i), 0.7, 0), (cut('bimp', BI[i], 0.05, 0.9), 0.5, 0))
