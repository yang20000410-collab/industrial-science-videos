"""
AI_3D_Workspace V3 Procedural Mechanical & UI Foley SFX Engine ("叮叮当当" Studio Pack)
Benchmarked against top-tier industrial explainers:
- Crystalline non-harsh modal bell/celesta chimes for dimension lines & formula pills
- Crisp watchmaker/caliper clicks for extension lines & digital readouts
- Warm brushed-metal hinge slides & hydraulic press thud+clink for 3D CAD motion
- Ascending pentatonic step chimes for multi-point deductions & summary tables
- Distinct acoustic polarity for Dual-Case Comparisons:
    * Pitfall / Defect / Collision -> Muted low-mid iron clunk / friction buzz
    * Optimal / Spec Met (✓)       -> Warm two-note fifth crystal chime (C6 -> G6)
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple
import numpy as np
import soundfile as sf

SR = 48000

# Musical pitch table (Hz) in warm C-major / G-major pentatonic register (1kHz - 3.5kHz clarity pocket)
NOTES_HZ: Dict[str, float] = {
    "G4": 392.00,
    "C5": 523.25,
    "D5": 587.33,
    "E5": 659.25,
    "G5": 783.99,
    "A5": 880.00,
    "C6": 1046.50,
    "D6": 1174.66,
    "E6": 1318.51,
    "G6": 1567.98,
    "A6": 1760.00,
    "C7": 2093.00,
}

PENTATONIC_SEQ = ["C6", "D6", "E6", "G6", "A6", "C7"]


def _env_exp(n: int, attack_s: float, decay_s: float, sr: int = SR) -> np.ndarray:
    t = np.arange(n, dtype=np.float64) / sr
    atk = np.clip(t / max(attack_s, 1e-4), 0.0, 1.0)
    dec = np.exp(-t / max(decay_s, 1e-3))
    # Smooth zero-crossing fade-out on final 8ms
    tail = min(int(0.008 * sr), n // 4)
    if tail > 0:
        dec[-tail:] *= np.linspace(1.0, 0.0, tail)
    return atk * dec


def _one_pole_lp(x: np.ndarray, cutoff_hz: float, sr: int = SR) -> np.ndarray:
    rc = 1.0 / (2.0 * math.pi * max(cutoff_hz, 20.0))
    dt = 1.0 / sr
    alpha = dt / (rc + dt)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def _one_pole_hp(x: np.ndarray, cutoff_hz: float, sr: int = SR) -> np.ndarray:
    return x - _one_pole_lp(x, cutoff_hz, sr)


def _stereo_micro_room(mono: np.ndarray, wet: float = 0.18, sr: int = SR) -> np.ndarray:
    """Short silky studio early-reflection stereo widener (~180ms) so chimes float cleanly above BGM."""
    pad = int(0.22 * sr)
    n = len(mono) + pad
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    left[: len(mono)] += mono
    right[: len(mono)] += mono

    taps_l = [(0.011, 0.34), (0.029, 0.22), (0.061, 0.13), (0.113, 0.07)]
    taps_r = [(0.017, 0.33), (0.037, 0.21), (0.073, 0.12), (0.131, 0.06)]
    lp = _one_pole_lp(mono, 4800.0, sr)
    for delay_s, gain in taps_l:
        d = int(delay_s * sr)
        if d + len(lp) <= n:
            left[d : d + len(lp)] += wet * gain * lp
    for delay_s, gain in taps_r:
        d = int(delay_s * sr)
        if d + len(lp) <= n:
            right[d : d + len(lp)] += wet * gain * lp
    return np.stack([left, right], axis=1)


# ---------------------------------------------------------------------------
# 1. Crystalline Dimension / Pill Pop Chime ("叮！" — Celesta + Precision Bell)
# ---------------------------------------------------------------------------
def gen_caliper_ping(pitch: str = "E6", gain: float = 0.42) -> np.ndarray:
    f0 = NOTES_HZ.get(pitch, 1318.51)
    dur = 0.36
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR

    # Modal bell/celesta partials: fundamental + octave + warm metallic 2.756x mode
    m1 = np.sin(2 * math.pi * f0 * t) * _env_exp(n, 0.0015, 0.115)
    m2 = 0.38 * np.sin(2 * math.pi * (2.0 * f0) * t) * _env_exp(n, 0.0010, 0.065)
    m3 = 0.19 * np.sin(2 * math.pi * (2.756 * f0) * t) * _env_exp(n, 0.0008, 0.035)

    # Crisp caliper micro-click transient (first 4ms)
    rng = np.random.default_rng(int(f0))
    click_n = int(0.0045 * SR)
    click = np.zeros(n, dtype=np.float64)
    noise = _one_pole_hp(rng.standard_normal(click_n), 2200.0)
    click[:click_n] = 0.28 * noise * np.linspace(1.0, 0.0, click_n) ** 2

    mono = gain * (m1 + m2 + m3 + click)
    return _stereo_micro_room(mono, wet=0.22)


# ---------------------------------------------------------------------------
# 2. Watchmaker / Micrometer Extension-Line Tick ("咔哒" — Crisp CAD Witness Line)
# ---------------------------------------------------------------------------
def gen_witness_tick(step: int = 0, gain: float = 0.30) -> np.ndarray:
    dur = 0.085
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f_click = 2400.0 + (step % 4) * 180.0
    tone = np.sin(2 * math.pi * f_click * t) * _env_exp(n, 0.0006, 0.012)
    tone2 = 0.45 * np.sin(2 * math.pi * (f_click * 1.62) * t) * _env_exp(n, 0.0005, 0.007)
    rng = np.random.default_rng(101 + step)
    snap = _one_pole_hp(rng.standard_normal(n), 2800.0) * _env_exp(n, 0.0004, 0.004)
    mono = gain * (0.65 * (tone + tone2) + 0.35 * snap)
    return _stereo_micro_room(mono, wet=0.10)


# ---------------------------------------------------------------------------
# 3. Ascending Step Chime ("叮·叮·叮·叮" — Bend Deductions / Table Rows)
# ---------------------------------------------------------------------------
def gen_step_chime(index: int = 0, gain: float = 0.38) -> np.ndarray:
    note = PENTATONIC_SEQ[min(index, len(PENTATONIC_SEQ) - 1)]
    return gen_caliper_ping(pitch=note, gain=gain)


# ---------------------------------------------------------------------------
# 4. Glowing Curve / Neutral-Axis Shimmer Draw ("叮·叮·叮~" — Harp/Celesta Micro-Gliss)
# ---------------------------------------------------------------------------
def gen_arc_glow_draw(dur: float = 0.42, gain: float = 0.30) -> np.ndarray:
    """Delicate 4-grain crystalline celesta micro-arpeggio + airy brushed shimmer (zero whistle)."""
    notes = ["G5", "C6", "D6", "G6"]
    spacings = [0.0, 0.055, 0.115, 0.180]
    gains = [0.42, 0.56, 0.72, 0.95]
    tot = int((dur + 0.35) * SR)
    out = np.zeros((tot, 2), dtype=np.float64)
    for nt, sp, g in zip(notes, spacings, gains):
        ping = gen_caliper_ping(nt, gain=gain * g)
        off = int(sp * SR)
        end = min(tot, off + len(ping))
        out[off:end] += ping[: end - off]
    # Subtle airy silk sweep underneath
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(77)
    env = np.sin(math.pi * np.clip(t / dur, 0.0, 1.0)) ** 1.4
    silk = _one_pole_lp(_one_pole_hp(rng.standard_normal(n), 1600.0), 4600.0) * env * (gain * 0.16)
    st_silk = _stereo_micro_room(silk, wet=0.25)
    out[: min(tot, len(st_silk))] += st_silk[: min(tot, len(st_silk))]
    return out


# ---------------------------------------------------------------------------
# 5. Sheet-Metal Hinge Fold / Slide Latch ("唰-咔哒" — Flange Fold / Unfold)
# ---------------------------------------------------------------------------
def gen_hinge_fold(step: int = 0, gain: float = 0.36) -> np.ndarray:
    dur = 0.24
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(300 + step)
    # Brushed metal slide (first 140ms)
    slide_env = np.sin(math.pi * np.clip(t / 0.15, 0.0, 1.0)) * (t < 0.15)
    slide = _one_pole_lp(_one_pole_hp(rng.standard_normal(n), 900.0), 3400.0) * slide_env * 0.26
    mono = gain * slide
    st = _stereo_micro_room(mono, wet=0.14)
    # Precision metallic latch + tuned modal ring at end of fold (125ms)
    latch_note = ["C5", "D5", "E5", "G5"][step % 4]
    f0 = NOTES_HZ[latch_note]
    ln = int(0.18 * SR)
    lt = np.arange(ln, dtype=np.float64) / SR
    metal = (
        0.55 * np.sin(2 * math.pi * f0 * lt) * _env_exp(ln, 0.001, 0.055)
        + 0.35 * np.sin(2 * math.pi * (f0 * 2.31) * lt) * _env_exp(ln, 0.0008, 0.028)
        + 0.25 * np.sin(2 * math.pi * 2950.0 * lt) * _env_exp(ln, 0.0005, 0.009)
    ) * gain
    latch_st = _stereo_micro_room(metal, wet=0.18)
    off = int(0.115 * SR)
    tot = max(len(st), off + len(latch_st))
    out = np.zeros((tot, 2), dtype=np.float64)
    out[: len(st)] += st
    out[off : off + len(latch_st)] += latch_st
    return out


# ---------------------------------------------------------------------------
# 6. Press-Brake Die Stamp / Clamp ("咚-叮！" — Hydraulic Press + Steel V-Die Ring)
# ---------------------------------------------------------------------------
def gen_press_stamp(gain: float = 0.44) -> np.ndarray:
    dur = 0.40
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    # Tight hydraulic low thump (110Hz -> 48Hz)
    f_body = 48.0 + 68.0 * np.exp(-t / 0.032)
    p_body = 2 * math.pi * np.cumsum(f_body) / SR
    thump = 0.68 * np.sin(p_body) * _env_exp(n, 0.0015, 0.068)
    # Crisp steel V-die contact ring ("当~")
    ring = (
        0.34 * np.sin(2 * math.pi * 1480.0 * t) * _env_exp(n, 0.001, 0.110)
        + 0.22 * np.sin(2 * math.pi * 3190.0 * t) * _env_exp(n, 0.0008, 0.055)
        + 0.14 * np.sin(2 * math.pi * 4820.0 * t) * _env_exp(n, 0.0005, 0.024)
    )
    mono = gain * (thump + ring)
    return _stereo_micro_room(mono, wet=0.20)


# ---------------------------------------------------------------------------
# 7. Golden Checkmark ✓ Confirm Chime ("叮咚 ✓" — Dual-Case Optimal Solution)
# ---------------------------------------------------------------------------
def gen_confirm_chime(gain: float = 0.42) -> np.ndarray:
    n1 = gen_caliper_ping("C6", gain=gain * 0.82)
    n2 = gen_caliper_ping("G6", gain=gain * 1.00)
    off = int(0.088 * SR)
    tot = max(len(n1), off + len(n2))
    out = np.zeros((tot, 2), dtype=np.float64)
    out[: len(n1)] += n1
    out[off : off + len(n2)] += n2
    return out


# ---------------------------------------------------------------------------
# 8. Pitfall / Defect / Collision Warning Clunk ("哐/闷响" — Dual-Case Failure)
# ---------------------------------------------------------------------------
def gen_warn_clunk(gain: float = 0.40) -> np.ndarray:
    dur = 0.30
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    # Dull two-note descending minor/tritone damped iron knock (370Hz -> 262Hz)
    k1 = (
        0.65 * np.sin(2 * math.pi * 370.0 * t) * _env_exp(n, 0.0012, 0.052)
        + 0.30 * np.sin(2 * math.pi * 555.0 * t) * _env_exp(n, 0.0010, 0.026)
    )
    off = int(0.075 * SR)
    n2 = n - off
    t2 = np.arange(n2, dtype=np.float64) / SR
    k2 = (
        0.72 * np.sin(2 * math.pi * 262.0 * t2) * _env_exp(n2, 0.0015, 0.075)
        + 0.28 * np.sin(2 * math.pi * 392.0 * t2) * _env_exp(n2, 0.0010, 0.035)
    )
    mono = np.zeros(n, dtype=np.float64)
    mono += k1
    mono[off:] += k2
    return _stereo_micro_room(gain * mono, wet=0.14)


# ---------------------------------------------------------------------------
# 9. Clean Airy Scene Transition Whoosh ("呼~" — Camera Cut / Split Reveal)
# ---------------------------------------------------------------------------
def gen_whoosh(dur: float = 0.32, gain: float = 0.26) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(909)
    raw = rng.standard_normal(n)
    band = _one_pole_lp(_one_pole_hp(raw, 320.0), 2900.0)
    env = np.sin(math.pi * np.clip(t / dur, 0.0, 1.0)) ** 1.6
    # Subtle stereo pan L -> R across the whoosh
    pan = np.linspace(0.30, 0.70, n)
    left = gain * band * env * np.cos(pan * math.pi * 0.5) * 1.4
    right = gain * band * env * np.sin(pan * math.pi * 0.5) * 1.4
    return np.stack([left, right], axis=1)


# ---------------------------------------------------------------------------
# Frame-Accurate Timeline Mixer
# ---------------------------------------------------------------------------
@dataclass
class SfxCue:
    time_s: float
    kind: str
    pitch_or_step: Optional[str | int] = None
    gain: float = 1.0
    pan: float = 0.0  # -1.0 (left case) to +1.0 (right case)


def render_sfx_cue(cue: SfxCue) -> np.ndarray:
    k = cue.kind
    if k == "ping":
        p = str(cue.pitch_or_step) if cue.pitch_or_step else "E6"
        st = gen_caliper_ping(pitch=p, gain=0.40 * cue.gain)
    elif k == "tick":
        s = int(cue.pitch_or_step) if cue.pitch_or_step is not None else 0
        st = gen_witness_tick(step=s, gain=0.30 * cue.gain)
    elif k == "step":
        s = int(cue.pitch_or_step) if cue.pitch_or_step is not None else 0
        st = gen_step_chime(index=s, gain=0.38 * cue.gain)
    elif k == "arc_glow":
        st = gen_arc_glow_draw(gain=0.34 * cue.gain)
    elif k == "hinge":
        s = int(cue.pitch_or_step) if cue.pitch_or_step is not None else 0
        st = gen_hinge_fold(step=s, gain=0.36 * cue.gain)
    elif k == "press":
        st = gen_press_stamp(gain=0.44 * cue.gain)
    elif k == "confirm":
        st = gen_confirm_chime(gain=0.42 * cue.gain)
    elif k == "warn":
        st = gen_warn_clunk(gain=0.40 * cue.gain)
    elif k == "whoosh":
        st = gen_whoosh(gain=0.26 * cue.gain)
    else:
        raise ValueError(f"Unknown SFX cue kind: {k}")

    if abs(cue.pan) > 1e-3:
        # Spatialize left-vs-right dual-case comparisons!
        l_gain = math.cos((cue.pan + 1.0) * math.pi * 0.25) * 1.25
        r_gain = math.sin((cue.pan + 1.0) * math.pi * 0.25) * 1.25
        st = st.copy()
        st[:, 0] *= l_gain
        st[:, 1] *= r_gain
    return st


def build_sfx_stem(total_duration_s: float, cues: List[SfxCue], out_wav: str) -> str:
    total_samples = int(math.ceil((total_duration_s + 0.5) * SR))
    mix = np.zeros((total_samples, 2), dtype=np.float64)
    for cue in cues:
        clip = render_sfx_cue(cue)
        start = max(0, int(round(cue.time_s * SR)))
        end = min(total_samples, start + len(clip))
        if end > start:
            mix[start:end] += clip[: end - start]
    # Soft tanh limiter at -1.5 dBFS so transients stay crystal clear and never clip
    peak = np.max(np.abs(mix))
    if peak > 0.84:
        mix = 0.84 * np.tanh(mix / 0.84)
    mix = mix[: int(round(total_duration_s * SR))]
    sf.write(out_wav, mix.astype(np.float32), SR)
    return out_wav
