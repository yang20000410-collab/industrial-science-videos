"""
AI_3D_Workspace Unified Studio Bootstrapper (Persisted on 30TB Google Drive)
Location on Cloud: /content/drive/MyDrive/AI_3D_Workspace/scripts/bootstrap.py
"""
import glob
import os
import shutil
import subprocess

ROOT = "/content/drive/MyDrive/AI_3D_Workspace"

ENV_MAP = {
    "cadquery":  ("cq_env",       "/content/cq_env/bin/python"),
    "build123d": ("b123d_env",    "/content/b123d_env/bin/python"),
    "freecad":   ("fc_env",       "/content/fc_env/bin/python"),
    "blender":   ("blender",      "/content/blender/blender"),
    "manim":     ("manim_env",    "/content/manim_env/bin/python"),
    "remotion":  ("remotion_env", "/content/remotion_env/node/bin/node"),
    "tts_audio": ("tts_env",      "/content/tts_env/bin/python"),
    "trellis":   ("trellis_env",  "/content/trellis_env/bin/python"),
    "hunyuan3d": ("hy3d_env",     "/content/hy3d_env/bin/python"),
}


def _ensure_zstd():
    if subprocess.call("command -v zstd >/dev/null 2>&1", shell=True) != 0:
        print("🔧 正在为当前新虚拟机安装 zstd 解压工具...")
        subprocess.check_call(
            "apt-get update -qq && apt-get install -y -qq zstd >/dev/null",
            shell=True,
        )


def ensure_video_sys_deps():
    marker = "/content/.video_sys_deps_v2_ok"
    if os.path.exists(marker):
        return
    print("🔧 正在补齐 Linux 无头光追 / Remotion Chromium / FluidSynth 交响音源 / LaTeX / FFmpeg 系统库...")
    pkgs = (
        "zstd xz-utils ffmpeg fluidsynth fluid-soundfont-gm "
        "fonts-noto-cjk fonts-noto-color-emoji fonts-jetbrains-mono fontconfig "
        "libxi6 libxrender1 libxxf86vm1 libxfixes3 libgl1 libegl1 libxkbcommon0 libsm6 "
        "libnss3 libdrm2 libxcomposite1 libxdamage1 libxrandr2 libgbm1 "
        "libcairo2-dev libpango1.0-dev pkg-config sox libsox-fmt-all "
        "texlive-latex-base texlive-latex-extra texlive-fonts-recommended dvisvgm"
    )
    subprocess.check_call(
        f"apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq {pkgs} >/dev/null",
        shell=True,
    )
    subprocess.call(
        "DEBIAN_FRONTEND=noninteractive apt-get install -y -qq libasound2t64 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 >/dev/null 2>&1 || "
        "DEBIAN_FRONTEND=noninteractive apt-get install -y -qq libasound2 libatk1.0-0 libatk-bridge2.0-0 libcups2 >/dev/null 2>&1",
        shell=True,
    )
    subprocess.call("fc-cache -fv >/dev/null 2>&1", shell=True)
    with open(marker, "w", encoding="utf-8") as f:
        f.write("ok")
    print("✅ 底层系统图形、Remotion 浏览器内核依赖、FluidSynth 交响音源、LaTeX 与音视频库已就绪！")


def setup_cache():
    os.makedirs(f"{ROOT}/cache/huggingface", exist_ok=True)
    os.makedirs(f"{ROOT}/cache/torch", exist_ok=True)
    os.makedirs("/content/whisper_cache", exist_ok=True)
    os.environ["HF_HOME"] = f"{ROOT}/cache/huggingface"
    os.environ["TORCH_HOME"] = f"{ROOT}/cache/torch"
    os.environ["WHISPER_CACHE"] = "/content/whisper_cache"
    nv_libs = ":".join(glob.glob("/content/tts_env/lib/python3.10/site-packages/nvidia/*/lib"))
    os.environ["LD_LIBRARY_PATH"] = f"{nv_libs}:/content/manim_env/lib:{os.environ.get('LD_LIBRARY_PATH', '')}"
    os.environ["PATH"] = (
        f"/content/remotion_env/node/bin:/content/manim_env/bin:/content/tts_env/bin:/content/cq_env/bin:"
        f"/usr/local/bin:/usr/bin:/bin:{os.environ.get('PATH', '')}"
    )
    print(f"✅ 权重缓存与动态链接库已绑定至 30TB 云盘: {ROOT}/cache/")


def restore(name: str) -> str:
    if not os.path.exists("/content/drive/MyDrive"):
        from google.colab import drive
        drive.mount("/content/drive")
    if name in ("blender", "manim", "remotion", "tts_audio"):
        ensure_video_sys_deps()
    else:
        _ensure_zstd()
    folder, bin_path = ENV_MAP[name]
    target_dir = f"/content/{folder}"
    archive = f"{ROOT}/envs/{folder}.tar.zst"
    if os.path.exists(bin_path):
        setup_cache()
        print(f"⚡ 检测到本地已有 {target_dir}，跳过重复解压。")
        return bin_path
    if not os.path.exists(archive):
        raise FileNotFoundError(f"云盘尚未归档 {archive}，请先构建并调用 save_env('{name}')")
    sz_mb = os.path.getsize(archive) / 1024 / 1024
    print(f"⚡ 正在从 30TB 云盘定向秒恢复 {name} ({sz_mb:.1f} MB)...")
    subprocess.check_call(f'tar -I "zstd -d -T0" -xf "{archive}" -C /content', shell=True)
    setup_cache()
    print(f"🎉 {name} 环境已就绪！入口: {bin_path}")
    return bin_path


def restore_studio() -> dict:
    """新虚拟机开机后一键恢复全套机械科普视频制片工作站"""
    ensure_video_sys_deps()
    bins = {}
    for k in ("cadquery", "blender", "manim", "remotion", "tts_audio"):
        arc = f"{ROOT}/envs/{ENV_MAP[k][0]}.tar.zst"
        if os.path.exists(arc):
            bins[k] = restore(k)
    setup_cache()
    print("🎬 全套机械科普视频制片工作站已 100% 恢复就绪:", bins)
    return bins


def save_env(name: str) -> str:
    _ensure_zstd()
    folder, _ = ENV_MAP[name]
    archive = f"{ROOT}/envs/{folder}.tar.zst"
    tmp_arc = f"/content/{folder}.tar.zst.tmp"
    print(f"📦 正在使用多线程 zstd 打包 {folder} -> 30TB 云盘...")
    subprocess.check_call(f'tar -I "zstd -T0 -3" -cf "{tmp_arc}" -C /content {folder}', shell=True)
    shutil.move(tmp_arc, archive)
    sz_mb = os.path.getsize(archive) / 1024 / 1024
    print(f"✅ {name} 环境包已归档至 30TB 云盘: {archive} ({sz_mb:.1f} MB)")
    return archive


def video_dir(episode_slug: str) -> str:
    p = f"{ROOT}/videos/{episode_slug}"
    for sub in ("scripts", "models/full", "models/cutaway", "audio", "subtitles", "overlays", "frames", "qa", "output"):
        os.makedirs(f"{p}/{sub}", exist_ok=True)
    return p
