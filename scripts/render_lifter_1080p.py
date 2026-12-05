# -*- coding: utf-8 -*-
"""
《模具设计中的斜顶原理》60.00s 中文单语 1080p60 BT.709 制片、快审与终片抽帧审计引擎（R2 终版）
功能模式：
  1. --events                     导出 audio/events.json 与 audio/subtitle_audit.json（断言全片与单条 ≤ 4.2 字/秒）
  2. --fast-review --tag r2       Playwright seek(t) 0 全片渲染直出（时间码角标一律放左上角！）：
                                    - review/sheet_cn_<tag>.jpg  (全片每 3s 一帧, 20 帧 5x4)
                                    - review/dense_cn_<tag>.jpg  (核心运动段 18s~35s 每 1s 一帧, 18 帧 6x3)
                                    - review/cuts_cn_<tag>.jpg   (13 个关键切点防空帧专项表 5x3)
                                    - review/mobile_cn_<tag>.jpg (8 帧 390px 手机竖屏缩略图 2x4)
  3. --jobs 2                     并行渲染完整 60.00s 1080p60 BT.709 中文视频（1920x1080, 60/1, yuv420p, tv,
                                  容器与 H.264 VUI 双标 bt709, 16~22 Mbps VBR + deband + CAS 0.25）+
                                  ffprobe 门禁 + 3 段 audit_motion (frozen_frames == 0)
  4. --extract-final-qa           直接从最终封装好的 output/EP_TEST_Lifter_CN_1080p60_BT709.mp4（单线程 -threads 1）
                                  抽取 4 套终审图组（时间码放左上角）+ 落盘 output/final_tech_audit.json +
                                  同步备份至 Google Drive 并 os.sync() 字节级 1:1 校验！
"""
import argparse
import base64
import hashlib
import http.server
import io
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path
import numpy as np

ENGINE = Path("/content/vibe_threejs_lab/engine")
DRV_DIR = Path("/content/drive/MyDrive/AI_3D_Workspace/videos/ep_test_lifter_60s")
CUT_TIMESTAMPS = [7.9, 8.0, 17.8, 18.0, 18.2, 18.4, 18.8, 33.8, 34.0, 34.2, 45.9, 46.0, 52.5, 53.0, 55.7]
RESET_TIMESTAMPS = [33.75, 34.00, 34.25, 34.50, 34.75, 35.00]
MOBILE_TIMESTAMPS = [2.5, 15.6, 25.0, 43.8, 48.0, 50.4, 53.5, 58.0]


def ensure_nvidia_egl_icd() -> None:
    nv_egl = Path("/usr/lib64-nvidia/libEGL_nvidia.so.0")
    icd = Path("/usr/share/glvnd/egl_vendor.d/10_nvidia.json")
    if nv_egl.exists() and not icd.exists():
        icd.parent.mkdir(parents=True, exist_ok=True)
        icd.write_text(
            '{"file_format_version":"1.0.0","ICD":{"library_path":"/usr/lib64-nvidia/libEGL_nvidia.so.0"}}',
            encoding="utf-8",
        )


def has_nvenc() -> bool:
    if not shutil.which("nvidia-smi"):
        return False
    r = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True)
    return "h264_nvenc" in r.stdout


ensure_nvidia_egl_icd()
USE_NVENC = has_nvenc()


class Handler(http.server.SimpleHTTPRequestHandler):
    proj = None

    def translate_path(self, path: str) -> str:
        p = path.split("?", 1)[0].split("#", 1)[0]
        if p.startswith("/engine/"):
            return str(ENGINE / p[len("/engine/"):])
        if p == "/" and not (self.proj / "index.html").exists():
            return str(ENGINE / "index.html")
        return str(self.proj / p.lstrip("/")) if p != "/" else str(self.proj / "index.html")

    def do_GET(self) -> None:
        if self.path.startswith("/favicon"):
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a) -> None:
        pass


def serve(proj: Path, port: int = 0):
    h = type("H", (Handler,), {"proj": proj})
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/"


def open_page(p, url: str):
    b = p.chromium.launch(args=[
        "--no-sandbox", "--disable-gpu-sandbox", "--disable-lcd-text",
        "--font-render-hinting=none", "--run-all-compositor-stages-before-draw",
        "--force-color-profile=srgb", "--enable-webgl", "--ignore-gpu-blocklist",
        "--use-gl=angle", "--use-angle=gl-egl",
    ])
    pg = b.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    pg.on("console", lambda m: m.type in ("error", "warning") and print("[page]", m.text, flush=True))
    pg.on("pageerror", lambda e: print("[pageerror]", e, flush=True))
    pg.goto(url)
    pg.wait_for_function("window.READY === true", timeout=180000)
    return b, pg


def with_page(proj: Path, fn):
    from playwright.sync_api import sync_playwright
    srv, url = serve(proj)
    try:
        with sync_playwright() as p:
            b, pg = open_page(p, url)
            try:
                return fn(pg)
            finally:
                b.close()
    finally:
        srv.shutdown()


def shot_cn(pg, t: float, fmt: str = "jpg") -> bytes:
    mime = "image/png" if fmt == "png" else "image/jpeg"
    q_arg = "" if fmt == "png" else ", 0.992"
    durl = pg.evaluate(f"""() => {{
        const c = document.getElementById('stage');
        if (window.setLang) window.setLang('cn');
        seek({t:.6f});
        return c.toDataURL('{mime}'{q_arg});
    }}""")
    return base64.b64decode(durl.split(",", 1)[1])


def load_pil_font(sz: int):
    from PIL import ImageFont
    try:
        return ImageFont.truetype(str(ENGINE / "fonts/JetBrainsMono.ttf"), sz)
    except Exception:
        return ImageFont.load_default()


def paste_grid(frames_with_ts: list, cols: int, tile_w: int, out_path: Path, pad: int = 0) -> None:
    """Assemble contact sheet with TOP-LEFT timecode badge (P2-5: zero subtitle overlap!)."""
    from PIL import Image, ImageDraw
    tile_h = tile_w * 9 // 16
    rows = -(-len(frames_with_ts) // cols)
    cw = cols * tile_w + (cols + 1) * pad
    ch = rows * tile_h + (rows + 1) * pad
    canvas = Image.new("RGB", (cw, ch), (14, 10, 7))
    draw = ImageDraw.Draw(canvas)
    font_sz = 15 if tile_w <= 400 else 20
    badge_w = 78 if tile_w <= 400 else 98
    badge_h = 22 if tile_w <= 400 else 28
    font = load_pil_font(font_sz)
    for i, (t, im) in enumerate(frames_with_ts):
        x = pad + (i % cols) * (tile_w + pad)
        y = pad + (i // cols) * (tile_h + pad)
        canvas.paste(im.resize((tile_w, tile_h), Image.LANCZOS), (x, y))
        # P2-5: Top-left badge avoids bottom subtitles AND top-right HUD completely!
        draw.rectangle([x, y, x + badge_w, y + badge_h], fill=(0, 0, 0))
        draw.text((x + 6, y + 3), f"{t:05.2f}s", font=font, fill=(255, 224, 130))
    canvas.save(out_path, quality=93)
    print(f"QA_SAVED: {out_path.name} ({cols}x{rows}, {len(frames_with_ts)} frames, {out_path.stat().st_size / 1024:.1f} KB)", flush=True)


def audit_subtitles(subtitles: list, max_cps: float = 4.2) -> dict:
    items, violations = [], []
    total_chars, total_dur = 0, 0.0
    for idx, s in enumerate(subtitles, 1):
        t0, t1 = float(s["t0"]), float(s["t1"])
        dur = round(t1 - t0, 3)
        text = str(s["text"])
        nonspace = len(re.sub(r"\s+", "", text))
        cjk_alnum = len(re.findall(r"[\u4e00-\u9fffA-Za-z0-9]", text))
        cps_strict = round(nonspace / max(0.001, dur), 3)
        cps_cjk = round(cjk_alnum / max(0.001, dur), 3)
        total_chars += nonspace
        total_dur += dur
        rec = {
            "index": idx, "t0": t0, "t1": t1, "duration_s": dur, "text": text,
            "chars_nonspace": nonspace, "chars_cjk_alnum": cjk_alnum,
            "cps_strict": cps_strict, "cps_cjk": cps_cjk, "pass": cps_strict <= max_cps,
        }
        items.append(rec)
        if cps_strict > max_cps:
            violations.append(rec)
    avg_cps = round(total_chars / max(0.001, total_dur), 3)
    max_observed = max((it["cps_strict"] for it in items), default=0.0)
    return {
        "total_subtitles": len(items),
        "total_chars_nonspace": total_chars,
        "total_spoken_s": round(total_dur, 3),
        "avg_cps_strict": avg_cps,
        "max_cps_strict": max_observed,
        "limit_cps": max_cps,
        "violation_count": len(violations),
        "status": "PASS" if (len(violations) == 0 and avg_cps <= max_cps) else "FAIL",
        "items": items,
    }


def export_events(proj: Path) -> None:
    (proj / "audio").mkdir(parents=True, exist_ok=True)

    def go(pg):
        if pg.evaluate("typeof window.setLang === 'function'"):
            pg.evaluate("window.setLang('cn')")
        ev = pg.evaluate("events()")
        m = pg.evaluate("({end: END, fps: FPS, meta: META})")
        subs = pg.evaluate("window.SUBTITLES || []")
        (proj / "audio/events.json").write_text(
            json.dumps({"end": m["end"], "fps": m["fps"], "meta": m["meta"], "events": ev}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        sub_audit = audit_subtitles(subs, max_cps=4.2)
        (proj / "audio/subtitle_audit.json").write_text(
            json.dumps(sub_audit, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        print(
            f"EVENTS_OK: {len(ev)} events | SUBTITLE_AUDIT: count={sub_audit['total_subtitles']}, "
            f"avg={sub_audit['avg_cps_strict']:.2f}/s, max={sub_audit['max_cps_strict']:.2f}/s "
            f"(limit <= 4.20/s) -> {sub_audit['status']}",
            flush=True,
        )
        assert sub_audit["status"] == "PASS", f"SUBTITLE SPEED VIOLATION: {sub_audit}"

    with_page(proj, go)


def fast_review(proj: Path, tag: str = "r2") -> None:
    from PIL import Image
    (proj / "review").mkdir(exist_ok=True)

    def grab(pg, ts_list):
        return [(t, Image.open(io.BytesIO(shot_cn(pg, t, fmt="png"))).convert("RGB")) for t in ts_list]

    def go(pg):
        ts_sheet = [round(i * 3.0 + 1.5, 2) for i in range(20)]
        paste_grid(grab(pg, ts_sheet), cols=5, tile_w=480, out_path=proj / f"review/sheet_cn_{tag}.jpg")

        ts_dense = [float(sec) for sec in range(18, 36)]
        paste_grid(grab(pg, ts_dense), cols=6, tile_w=400, out_path=proj / f"review/dense_cn_{tag}.jpg")

        paste_grid(grab(pg, CUT_TIMESTAMPS), cols=5, tile_w=440, out_path=proj / f"review/cuts_cn_{tag}.jpg")

        paste_grid(grab(pg, RESET_TIMESTAMPS), cols=3, tile_w=540, out_path=proj / f"review/reset_cn_{tag}.jpg")

        paste_grid(grab(pg, MOBILE_TIMESTAMPS), cols=2, tile_w=390, out_path=proj / f"review/mobile_cn_{tag}.jpg", pad=12)

    with_page(proj, go)


def make_ffmpeg_1080p_bt709_proc(out_path: Path, fps: float, fmt: str = "jpg"):
    gop = max(15, int(fps))
    in_codec = "png" if fmt == "png" else "mjpeg"
    if fmt == "png":
        scale_flt = "scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int:out_range=tv:out_color_matrix=bt709"
    else:
        scale_flt = "scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int:in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709"

    vf = (
        f"deband=1thr=0.015:2thr=0.015:3thr=0.015:range=16:blur=1,"
        f"{scale_flt},"
        f"cas=strength=0.25,"
        f"eq=contrast=1.02:saturation=1.04:gamma=1.00,"
        f"noise=alls=1.4:allf=t+u,"
        f"format=yuv420p"
    )
    if USE_NVENC:
        vcodec = [
            "-c:v", "h264_nvenc", "-preset", "p7", "-tune", "hq",
            "-rc", "vbr", "-b:v", "18M", "-minrate", "16M", "-maxrate", "22M", "-bufsize", "32M",
            "-multipass", "fullres", "-spatial-aq", "1", "-temporal-aq", "1", "-aq-strength", "8",
            "-bf", "0", "-g", str(gop), "-profile:v", "high", "-level:v", "4.2",
        ]
    else:
        vcodec = [
            "-c:v", "libx264", "-preset", "medium",
            "-b:v", "18M", "-minrate", "16M", "-maxrate", "22M", "-bufsize", "32M",
            "-bf", "0", "-g", str(gop), "-profile:v", "high", "-level:v", "4.2",
        ]

    cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "image2pipe", "-vcodec", in_codec, "-framerate", str(fps), "-i", "-",
        "-vf", vf,
        "-r", str(fps), "-fps_mode", "cfr", "-video_track_timescale", "15360",
        *vcodec, "-pix_fmt", "yuv420p",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0",
        "-movflags", "+faststart", str(out_path),
    ]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE)


def render_clip(proj: Path, a: float, b: float, name: str, fmt: str = "jpg") -> None:
    out_cn = proj / f"renders/{name}_cn.mp4"

    def go(pg):
        end, fps = pg.evaluate("END"), pg.evaluate("FPS")
        bb = min(b, end)
        ff = make_ffmpeg_1080p_bt709_proc(out_cn, fps, fmt)
        n0, n1 = round(a * fps), round(bb * fps)
        t_start = time.time()
        for i in range(n0, n1):
            ff.stdin.write(shot_cn(pg, i / fps, fmt=fmt))
            if (i - n0) % 120 == 0:
                fps_eff = (i - n0 + 1) / max(0.01, time.time() - t_start)
                print(f"  [{name}] {i - n0}/{n1 - n0} ({fps_eff:.2f} 1080p-fps, fmt={fmt})", flush=True)
        ff.stdin.close()
        rc = ff.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg 1080p60 BT.709 failed: rc={rc}")
        print(f"done {name} ({bb - a:.2f}s, 1080p60 BT.709 CN, {'NVENC' if USE_NVENC else 'x264'})", flush=True)

    with_page(proj, go)


def audit_motion(mp4: Path, start_s: float, tag: str, n_frames: int = 180) -> dict:
    cmd = [
        "ffmpeg", "-v", "error", "-threads", "1", "-ss", f"{start_s:.2f}", "-i", str(mp4),
        "-frames:v", str(n_frames), "-vf", "scale=320:180",
        "-f", "rawvideo", "-pix_fmt", "gray", "-",
    ]
    raw = subprocess.check_output(cmd)
    frames = np.frombuffer(raw, dtype=np.uint8).reshape((-1, 180, 320))
    assert len(frames) == n_frames, f"Expected {n_frames} frames, got {len(frames)}"
    diffs = np.abs(frames[1:].astype(np.float32) - frames[:-1].astype(np.float32)).mean(axis=(1, 2))
    frozen = int(np.sum(diffs < 0.005))
    mean_d = float(diffs.mean())
    print(f"MOTION_AUDIT [{mp4.name} | {tag}@{start_s:.1f}s] ({n_frames}f): frozen_frames={frozen}, mean_delta={mean_d:.4f}", flush=True)
    assert frozen == 0, f"GATE 3 FAIL ({tag}): frozen_frames={frozen}"
    return {"tag": tag, "start_s": start_s, "n_frames": n_frames, "frozen_frames": frozen, "mean_delta": round(mean_d, 4)}


def audit_video_specs(mp4: Path, expected_frames: int = 3600) -> dict:
    probe = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(mp4),
    ], text=True))
    vs = [s for s in probe["streams"] if s["codec_type"] == "video"][0]
    a_streams = [s for s in probe["streams"] if s["codec_type"] == "audio"]
    br_mbps = int(probe["format"]["bit_rate"]) / 1e6
    info = {
        "file": mp4.name,
        "size_bytes": mp4.stat().st_size,
        "size_mb": round(mp4.stat().st_size / 1024 / 1024, 2),
        "duration_s": round(float(probe["format"]["duration"]), 3),
        "width": int(vs["width"]),
        "height": int(vs["height"]),
        "avg_frame_rate": vs["avg_frame_rate"],
        "nb_frames": int(vs["nb_frames"]),
        "bitrate_mbps": round(br_mbps, 2),
        "pix_fmt": vs.get("pix_fmt"),
        "color_range": vs.get("color_range"),
        "color_space": vs.get("color_space"),
        "color_transfer": vs.get("color_transfer"),
        "color_primaries": vs.get("color_primaries"),
        "audio_codec": a_streams[0]["codec_name"] if a_streams else None,
        "audio_sample_rate": int(a_streams[0]["sample_rate"]) if a_streams else None,
    }
    print("FFPROBE_AUDIT:", json.dumps(info, ensure_ascii=False), flush=True)
    assert info["width"] == 1920 and info["height"] == 1080, f"Unexpected resolution: {info}"
    assert info["avg_frame_rate"] == "60/1", f"Non-60fps CFR: {info['avg_frame_rate']}"
    assert info["nb_frames"] == expected_frames, f"Unexpected nb_frames: {info['nb_frames']} != {expected_frames}"
    assert info["pix_fmt"] == "yuv420p", f"Invalid pix_fmt: {info['pix_fmt']}"
    assert info["color_range"] == "tv", f"Invalid color_range: {info['color_range']}"
    assert info["color_space"] == "bt709", f"Invalid color_space: {info['color_space']}"
    assert info["color_transfer"] == "bt709", f"Invalid color_transfer: {info['color_transfer']}"
    assert info["color_primaries"] == "bt709", f"Invalid color_primaries: {info['color_primaries']}"
    assert info["bitrate_mbps"] >= 15.0, f"Bitrate {info['bitrate_mbps']} Mbps < 15.0 Mbps floor!"
    return info


def render_parallel(proj: Path, jobs: int, fmt: str = "jpg") -> None:
    end, fps = with_page(proj, lambda pg: (pg.evaluate("END"), pg.evaluate("FPS")))
    total = round(end * fps)
    cuts = [round(total * i / jobs) for i in range(jobs + 1)]
    parts, procs = [], []
    for i in range(jobs):
        name = f"_part{i:02d}"
        parts.append(proj / f"renders/{name}_cn.mp4")
        procs.append(subprocess.Popen(
            [
                sys.executable, str(Path(__file__).resolve()), str(proj),
                "--clip", repr(cuts[i] / fps), repr(cuts[i + 1] / fps), name, "--fmt", fmt,
            ],
            stdout=None if i == 0 else subprocess.DEVNULL,
        ))
    if any(p.wait() for p in procs):
        sys.exit("A parallel 1080p60 worker failed!")

    lst = proj / "renders/_parts_cn.txt"
    lst.write_text("".join(f"file '{p.as_posix()}'\n" for p in parts), encoding="utf-8")
    out_raw = proj / "renders/raw_1080p_cn.mp4"
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0",
        "-i", str(lst), "-c", "copy",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-movflags", "+faststart", str(out_raw),
    ], check=True)
    for p in parts + [lst]:
        p.unlink()
    print(f"CONCAT_1080P_OK: {out_raw} ({out_raw.stat().st_size / 1024 / 1024:.2f} MB)", flush=True)

    spec_info = audit_video_specs(out_raw, expected_frames=total)
    m1 = audit_motion(out_raw, 10.0, "beat1_parts_id", 180)
    m2 = audit_motion(out_raw, 21.0, "beat2_core_lifter", 180)
    m3 = audit_motion(out_raw, 36.0, "beat3_formula_counter", 180)
    (proj / "renders/render_audit.json").write_text(
        json.dumps({"video_spec": spec_info, "motion_audits": [m1, m2, m3]}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print("RENDER_1080P60_ALL_GATES_PASS", flush=True)


def extract_frame_mp4(mp4: Path, t: float):
    from PIL import Image
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-threads", "1",
        "-ss", f"{t:.3f}", "-i", str(mp4),
        "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-",
    ])
    return Image.open(io.BytesIO(raw)).convert("RGB")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def extract_final_qa_and_backup(proj: Path) -> None:
    final_mp4 = proj / "output/EP_TEST_Lifter_CN_1080p60_BT709.mp4"
    assert final_mp4.exists(), f"Missing final muxed MP4: {final_mp4}"
    qa_dir = proj / "output/final_qa"
    qa_dir.mkdir(parents=True, exist_ok=True)

    # 1. Final ffprobe + motion audits directly on the muxed final MP4!
    spec_info = audit_video_specs(final_mp4, expected_frames=3600)
    m1 = audit_motion(final_mp4, 10.0, "final_beat1", 180)
    m2 = audit_motion(final_mp4, 21.0, "final_beat2", 180)
    m3 = audit_motion(final_mp4, 36.0, "final_beat3", 180)
    m4 = audit_motion(final_mp4, 55.2, "final_summary", 180)

    audio_audit = {}
    aa_path = proj / "audio/audio_audit.json"
    if aa_path.exists():
        audio_audit = json.loads(aa_path.read_text(encoding="utf-8"))

    tech_audit = {
        "video_spec": spec_info,
        "sha256": sha256_file(final_mp4),
        "motion_audits": [m1, m2, m3, m4],
        "frozen_frames_total": sum(m["frozen_frames"] for m in (m1, m2, m3, m4)),
        "audio_audit": audio_audit,
        "status": "PASS",
    }
    tech_path = proj / "output/final_tech_audit.json"
    tech_path.write_text(json.dumps(tech_audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"TECH_AUDIT_SAVED: {tech_path}", flush=True)

    # 2. Extract 4 final review sheets directly from the final MP4 (single-threaded -threads 1, TOP-LEFT timecode!)
    ts_sheet = [round(i * 3.0 + 1.5, 2) for i in range(20)]
    paste_grid([(t, extract_frame_mp4(final_mp4, t)) for t in ts_sheet], cols=5, tile_w=480, out_path=qa_dir / "final_sheet_3s.jpg")

    ts_dense = [float(sec) for sec in range(18, 36)]
    paste_grid([(t, extract_frame_mp4(final_mp4, t)) for t in ts_dense], cols=6, tile_w=400, out_path=qa_dir / "final_dense_1fps.jpg")

    paste_grid([(t, extract_frame_mp4(final_mp4, t)) for t in CUT_TIMESTAMPS], cols=5, tile_w=440, out_path=qa_dir / "final_cuts_check.jpg")

    paste_grid([(t, extract_frame_mp4(final_mp4, t)) for t in RESET_TIMESTAMPS], cols=3, tile_w=540, out_path=qa_dir / "final_reset_4fps.jpg")

    paste_grid([(t, extract_frame_mp4(final_mp4, t)) for t in MOBILE_TIMESTAMPS], cols=2, tile_w=390, out_path=qa_dir / "final_mobile_390w.jpg", pad=12)

    # 3. Backup to Google Drive with os.sync() and 1:1 byte-size verification!
    (DRV_DIR / "output").mkdir(parents=True, exist_ok=True)
    (DRV_DIR / "review_final").mkdir(parents=True, exist_ok=True)
    (DRV_DIR / "scripts").mkdir(parents=True, exist_ok=True)

    for fn in ("index.html", "film.js", "build_lifter_cad.py", "build_lifter_audio.py", "render_lifter_1080p.py"):
        src = proj / fn
        if src.exists():
            shutil.copy2(src, DRV_DIR / "scripts" / fn)

    copy_pairs = [
        (final_mp4, DRV_DIR / "output" / final_mp4.name),
        (tech_path, DRV_DIR / "output" / tech_path.name),
        (proj / "audio/ep_test_lifter_master_audio.m4a", DRV_DIR / "output/ep_test_lifter_master_audio.m4a"),
        (proj / "fcl_audit_lifter.json", DRV_DIR / "review_final/fcl_audit_lifter.json"),
        (proj / "audio/subtitle_audit.json", DRV_DIR / "review_final/subtitle_audit.json"),
        (proj / "audio/events.json", DRV_DIR / "review_final/events.json"),
        (proj / "audio/audio_audit.json", DRV_DIR / "review_final/audio_audit.json"),
        (proj / "audio/waveform_cn.png", DRV_DIR / "review_final/waveform_cn.png"),
        (proj / "audio/spectrum_cn.png", DRV_DIR / "review_final/spectrum_cn.png"),
        (qa_dir / "final_sheet_3s.jpg", DRV_DIR / "review_final/final_sheet_3s.jpg"),
        (qa_dir / "final_dense_1fps.jpg", DRV_DIR / "review_final/final_dense_1fps.jpg"),
        (qa_dir / "final_cuts_check.jpg", DRV_DIR / "review_final/final_cuts_check.jpg"),
        (qa_dir / "final_reset_4fps.jpg", DRV_DIR / "review_final/final_reset_4fps.jpg"),
        (qa_dir / "final_mobile_390w.jpg", DRV_DIR / "review_final/final_mobile_390w.jpg"),
    ]
    for src, dst in copy_pairs:
        if src.exists():
            shutil.copy2(src, dst)
    os.sync()
    for src, dst in copy_pairs:
        if src.exists():
            assert dst.exists() and dst.stat().st_size == src.stat().st_size > 0, f"Drive sync mismatch: {dst}"
    print(f"DRIVE_SYNC_VERIFIED: {DRV_DIR} ({final_mp4.stat().st_size:,d} bytes MP4 + all QA artifacts)", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="1080p60 BT.709 CN Renderer, Fast-Review & Final QA Engine")
    parser.add_argument("proj_dir", type=str, help="Project directory containing index.html and film.js")
    parser.add_argument("--events", action="store_true", help="Export events.json and subtitle_audit.json")
    parser.add_argument("--fast-review", action="store_true", help="Generate sheet/dense/cuts/mobile QA sheets via seek(t)")
    parser.add_argument("--tag", type=str, default="r2", help="Tag suffix for fast-review outputs")
    parser.add_argument("--clip", nargs=3, metavar=("A", "B", "NAME"), help="Render single time range [A, B]")
    parser.add_argument("--jobs", type=int, default=2, help="Parallel worker count for full 1080p60 render")
    parser.add_argument("--fmt", choices=["jpg", "png"], default="jpg", help="Pipe image format")
    parser.add_argument("--extract-final-qa", action="store_true", help="Extract final QA sheets from final MP4 & sync Drive")
    args = parser.parse_args()

    proj = Path(args.proj_dir).resolve()
    (proj / "renders").mkdir(parents=True, exist_ok=True)
    if args.events:
        export_events(proj)
    elif args.fast_review:
        fast_review(proj, tag=args.tag)
    elif args.clip:
        render_clip(proj, float(args.clip[0]), float(args.clip[1]), args.clip[2], fmt=args.fmt)
    elif args.extract_final_qa:
        extract_final_qa_and_backup(proj)
    else:
        render_parallel(proj, jobs=args.jobs, fmt=args.fmt)


if __name__ == "__main__":
    main()
