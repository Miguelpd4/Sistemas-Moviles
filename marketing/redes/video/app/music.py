"""Música propia para los vídeos (sin derechos de terceros).

Uso: python3 music.py <estilo> <duración_s> <drop_s> <salida.wav> [semilla]
Estilos: dembow (reggaetón), house (pop bailable), trap (urbano lento), funk (pop alegre).
Antes del drop suena una intro filtrada (acordes y melodía suave); en el drop entra todo.
"""
import sys
import wave
import numpy as np

SR = 44100
rng = np.random.default_rng(int(sys.argv[5]) if len(sys.argv) > 5 else 7)

STYLES = {
    # bpm, tónica (MIDI), progresión (grados sobre la escala menor natural), patrón
    'dembow': dict(bpm=96, root=57, prog=[0, 5, 2, 6], minor=True),     # Am F C G
    'house': dict(bpm=122, root=60, prog=[5, 3, 0, 4], minor=False),   # Am F C G en Do mayor (vi IV I V)
    'trap': dict(bpm=140, root=54, prog=[0, 5, 3, 4], minor=True),     # F#m D Bm C#
    'funk': dict(bpm=112, root=62, prog=[0, 3, 4, 3], minor=False),    # D G A G
}
MAJOR = [0, 2, 4, 5, 7, 9, 11]
MINOR = [0, 2, 3, 5, 7, 8, 10]


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, a=0.005, d=0.1, s=0.6, r=0.05, length=None):
    length = length or n
    t = np.arange(n) / SR
    e = np.ones(n) * s
    ai = int(a * SR)
    di = int(d * SR)
    if ai:
        e[:ai] = np.linspace(0, 1, ai)
    if di:
        e[ai:ai + di] = np.linspace(1, s, min(di, max(0, n - ai)))[: len(e[ai:ai + di])]
    ri = int(r * SR)
    if ri and n > ri:
        e[-ri:] *= np.linspace(1, 0, ri)
    return e


def lowpass(x, cutoff):
    # Filtro de un polo, rápido y suficiente para suavizar.
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    b = 1 - a
    for i in range(len(x)):
        acc = b * x[i] + a * acc
        y[i] = acc
    return y


def lowpass_fast(x, cutoff):
    # Dos pasadas de media móvil (aprox. paso bajo) para señales largas.
    k = max(1, int(SR / cutoff / 2))
    ker = np.ones(k) / k
    return np.convolve(np.convolve(x, ker, 'same'), ker, 'same')


def saw(f, n, detune=0.0):
    t = np.arange(n) / SR
    out = 2 * ((t * f) % 1) - 1
    if detune:
        out = 0.5 * out + 0.5 * (2 * ((t * f * (1 + detune)) % 1) - 1)
    return out


def kick(n=int(0.35 * SR)):
    t = np.arange(n) / SR
    f = 48 + 120 * np.exp(-30 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-7 * t) + 0.2 * np.sin(ph) * np.exp(-40 * t)


def snare(n=int(0.22 * SR), tone=190):
    t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    noise = noise - lowpass_fast(noise, 1500)
    return 0.7 * noise * np.exp(-18 * t) + 0.35 * np.sin(2 * np.pi * tone * t) * np.exp(-25 * t)


def clap(n=int(0.25 * SR)):
    t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    noise = noise - lowpass_fast(noise, 1200)
    e = np.exp(-22 * t)
    for k in (0.0, 0.011, 0.022):
        e += np.where(t >= k, np.exp(-150 * (t - k)), 0) * 0.6
    return noise * e * 0.6


def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    noise = noise - lowpass_fast(noise, 6000)
    return noise * np.exp(-(14 if open_ else 80) * t) * 0.22


def pluck(f, n):
    # Karplus-Strong suave para la melodía.
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    out = np.empty(n)
    for i in range(n):
        v = buf[i % p]
        out[i] = v
        buf[i % p] = 0.5 * (v + buf[(i + 1) % p]) * 0.996
    return out


def add(track, sig, at, gain=1.0):
    i = int(at * SR)
    if i >= len(track):
        return
    sig = sig.copy()
    f = min(len(sig), int(0.006 * SR))
    sig[-f:] *= np.linspace(1, 0, f)  # sin chasquidos al cortar la nota
    j = min(len(track), i + len(sig))
    track[i:j] += sig[: j - i] * gain


def build(style, dur, drop):
    cfg = STYLES[style]
    bpm = cfg['bpm']
    beat = 60 / bpm
    bar = 4 * beat
    s16 = beat / 4
    n = int(dur * SR) + SR
    scale = MINOR if cfg['minor'] else MAJOR
    root = cfg['root']

    def degree(d, octave=0):
        return root + 12 * (octave + d // 7) + scale[d % 7]

    drums = np.zeros(n)
    bass = np.zeros(n)
    pads = np.zeros(n)
    lead = np.zeros(n)
    arp = np.zeros(n)

    K, S, C = kick(), snare(), clap()
    HC, HO = hat(), hat(True)

    # Melodía con gancho: un motivo de 2 compases repetido con variación.
    motif_len = 16
    pent = [0, 2, 4, 7, 9] if not cfg['minor'] else [0, 3, 5, 7, 10]
    motif = []
    for k in range(motif_len):
        if rng.random() < (0.62 if k % 2 == 0 else 0.35):
            motif.append(int(rng.choice(pent)) + int(rng.choice([0, 0, 12])))
        else:
            motif.append(None)
    motif[0] = pent[2]

    bars = int(dur / bar) + 2
    for b in range(bars):
        t0 = b * bar
        chord_deg = cfg['prog'][b % len(cfg['prog'])]
        triad = [degree(chord_deg, -1), degree(chord_deg + 2, -1), degree(chord_deg + 4, -1)]
        # Acordes (pad con dos sierras desafinadas).
        pn = int(bar * SR)
        pad = sum(saw(mtof(m), pn, 0.004) for m in triad) / 3
        pad *= env(pn, a=0.08, d=0.3, s=0.7, r=0.15)
        add(pads, pad, t0, 0.5)
        # Bajo.
        bass_root = degree(chord_deg, -2)
        for step in range(16):
            ts = t0 + step * s16
            hit = False
            if style == 'dembow':
                hit = step in (0, 3, 6, 8, 11, 14)
            elif style == 'house':
                hit = step in (2, 6, 10, 14)
            elif style == 'trap':
                hit = step in (0, 7, 10)
            elif style == 'funk':
                hit = step in (0, 3, 6, 8, 10, 13)
            if hit:
                ln = int(s16 * (3 if style == 'trap' else 1.6) * SR)
                f = mtof(bass_root + (12 if style == 'funk' and step in (6, 13) else 0))
                tt = np.arange(ln) / SR
                if style == 'trap':
                    sig = np.sin(2 * np.pi * f * tt) * np.exp(-1.2 * tt)
                else:
                    sig = (0.7 * np.sin(2 * np.pi * f * tt) + 0.3 * saw(f, ln)) * env(ln, a=0.004, d=0.08, s=0.7, r=0.03)
                add(bass, sig, ts, 0.55)
        # Batería.
        for step in range(16):
            ts = t0 + step * s16
            if style == 'dembow':
                if step % 4 == 0:
                    add(drums, K, ts, 0.9)
                if step in (3, 6, 11, 14):
                    add(drums, S, ts, 0.75)
                if step % 2 == 0:
                    add(drums, HC, ts, 0.5)
            elif style == 'house':
                if step % 4 == 0:
                    add(drums, K, ts, 0.95)
                if step in (4, 12):
                    add(drums, C, ts, 0.8)
                if step % 4 == 2:
                    add(drums, HO, ts, 0.55)
                elif step % 2 == 1:
                    add(drums, HC, ts, 0.3)
            elif style == 'trap':
                if step in (0, 10) or (b % 2 and step == 7):
                    add(drums, K, ts, 0.95)
                if step == 8:
                    add(drums, C, ts, 0.85)
                add(drums, HC, ts, 0.35 if step % 2 == 0 else 0.22)
                if b % 2 == 1 and step >= 13:
                    add(drums, HC, ts + s16 / 2, 0.25)
            elif style == 'funk':
                if step in (0, 6, 10):
                    add(drums, K, ts, 0.9)
                if step in (4, 12):
                    add(drums, S, ts, 0.8)
                add(drums, HC, ts, 0.32 if step % 2 == 0 else 0.18)
        # Melodía (motivo de 2 compases, el segundo par de compases una octava arriba en la nota final).
        for step in range(16):
            k = (b % 2) * 8 + step // 2 if False else (b % 2) * 16 // 2 + step
            note = motif[(b % 2) * 8 + step // 2] if step % 2 == 0 else None
            if note is None:
                continue
            m = root + note + (12 if b % 4 == 3 and step >= 12 else 0)
            ln = int(s16 * 2.2 * SR)
            sig = pluck(mtof(m), ln) * env(ln, a=0.002, d=0.15, s=0.5, r=0.05)
            add(lead, sig, t0 + step * s16, 0.42)
        # Arpegio suave en semicorcheas.
        for step in range(16):
            m = triad[step % 3] + 12 + (12 if step % 6 >= 3 else 0)
            ln = int(s16 * 0.9 * SR)
            tt = np.arange(ln) / SR
            sig = np.sin(2 * np.pi * mtof(m) * tt) * np.exp(-14 * tt)
            add(arp, sig, t0 + step * s16, 0.10)

    pads = lowpass_fast(pads, 2200)
    t = np.arange(n) / SR
    # Intro filtrada y más baja antes del drop; en el drop entra todo.
    full = np.clip((t - drop) / 0.05, 0, 1)
    intro_pads = lowpass_fast(pads, 700)
    intro_lead = lowpass_fast(lead, 1500)
    mix = (
        drums * full
        + bass * (0.25 + 0.75 * full)
        + intro_pads * (1 - full) * 0.9 + pads * full * 0.75
        + intro_lead * (1 - full) * 0.6 + lead * full
        + arp * (0.5 + 0.5 * full)
    )
    # Subida de ruido justo antes del drop.
    if drop > 0.8:
        rl = int(0.8 * SR)
        riser = rng.uniform(-1, 1, rl)
        riser = riser - lowpass_fast(riser, 2500)
        riser *= np.linspace(0, 0.25, rl) ** 2 * 4
        add(mix, riser, drop - 0.8, 0.5)
    mix = mix[: int(dur * SR)]
    fade = int(0.8 * SR)
    mix[-fade:] *= np.linspace(1, 0, fade)
    mix[: int(0.03 * SR)] *= np.linspace(0, 1, int(0.03 * SR))
    peak = np.max(np.abs(mix)) or 1
    mix = np.tanh(1.3 * mix / peak) / np.tanh(1.3) * 0.85
    return mix


def save(path, x):
    stereo = np.stack([x, x], axis=1)
    data = (np.clip(stereo, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


if __name__ == '__main__':
    style, dur, drop, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    save(out, build(style, dur, drop))
    print('ok', out)
