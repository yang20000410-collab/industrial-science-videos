"""
AI_3D_Workspace V3 Visual Kit — Cross-Section Slice Dimensioning & Dual-Case Comparison
Location on Cloud: /content/drive/MyDrive/AI_3D_Workspace/scripts/v3_visual_kit.py

Provides:
1. Blender 3D Warm-Obsidian Studio & Dust-Mote Atmosphere + Exact 3D->2D Pixel Anchor Exporter
2. pycairo 60fps ARGB Overlay Primitives:
   - Geometry-locked glowing fillet arcs & dashed tangent boundaries (直边 | 圆弧)
   - Architectural CAD witness lines + animated double-arrow dimension bars + frosted capsule pills
   - Cumulative tolerance stack-up red zone boxes (±0.15 x 3 -> ±0.45)
   - Dual-case comparison highlights (Coral-Red Pitfall vs. Warm-Gold Optimal + ✓ checkmark)
   - Minimalist top-right chapter layer indicator (••••◦ 第 X 层) & golden gradient punchline subtitles
"""
from __future__ import annotations

import math
from typing import Dict, List, Optional, Tuple

# Palette Tokens (sRGB 0..1 for pycairo)
COL_GOLD_BRIGHT = (1.00, 0.82, 0.48)      # #FFD17A
COL_GOLD_MAIN   = (0.95, 0.72, 0.35)      # #F2B859
COL_GOLD_BORDER = (0.91, 0.69, 0.35)      # #E8B059
COL_CORAL_RED   = (0.96, 0.36, 0.30)      # #F55C4D
COL_ICE_WHITE   = (0.96, 0.95, 0.93)      # #F5F2ED
COL_MUTED_GRAY  = (0.68, 0.66, 0.62)      # #AEA89E
COL_DARK_PILL   = (0.08, 0.07, 0.06)      # #14120F

# V4 Mobile-First Typography & Geometry Scale (@1920x1080, calibrated for ÷4.92 390px portrait phone legibility)
FONT_SUBTITLE_SINGLE = 92.0   # T0: Single-line borderless bottom subtitle (88~98px, 5~14 chars)
FONT_SUBTITLE_DUAL   = 56.0   # T0-Bilingual: Dual-line main subtitle floor (>=52px)
FONT_HERO_CALLOUT    = 66.0   # T1: Hero impact number / bare formula ('2.4 吨', 'V 口宽 → 圆角 ≈ 4')
FONT_CAPSULE_L3      = 42.0   # T2: Core formula / golden rule capsule (40~50px, <=1 per screen)
FONT_MICRO_TAG_L2    = 40.0   # T2: Transient action / fault dark pill ('推', '顶出', '压死', '卡死')
FONT_LEADER_L1       = 40.0   # T3: Borderless part / dimension bare leader text (38~44px, 2~6 chars)
FONT_TABLE_COMPARE   = 44.0   # T4: 4-row core comparison table body (header 52px)
FONT_TABLE_COMPACT   = 34.0   # T4: Side live readout / 8-row summary table (hard floor >=32px)
FONT_HUD_LAYER       = 30.0   # T5: Top-right '第 X 层'
FONT_HUD_TITLE       = 27.0   # T5: Top-right chapter subtitle (hard floor >=26px)
LEADER_LINE_WIDTH    = 2.6    # Crisp straight gold leader stroke width (px)
TARGET_DOT_RADIUS    = 6.5    # Solid glowing gold target dot radius (diameter 13px)



def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def ease_out_back(x: float) -> float:
    x = max(0.0, min(1.0, x))
    c1 = 1.70158
    c3 = c1 + 1.0
    return 1.0 + c3 * ((x - 1.0) ** 3) + c1 * ((x - 1.0) ** 2)


def snappy_pop(
    f_idx: int,
    trig_f: int,
    dur_f: int = 11,
    out_f: int = -1,
    out_dur_f: int = 8,
) -> Tuple[float, float]:
    """
    V4 Zero-Latency Snappy Callout Pop-In (`11 frames = 0.183s` @ 60fps):
    - Driven by integer frame `f_idx` (NEVER normalized shot ratio `u`), guaranteeing constant 0.18s snap regardless of shot length.
    - Starts pre-formed at `scale = 0.84` (`0.84 -> 1.03 -> 1.00`) + 5-frame opacity ramp (`0.08s`), eliminating dead-zones and balloon lag.
    """
    if f_idx < trig_f:
        return (0.0, 0.0)
    if out_f > 0 and f_idx >= out_f + out_dur_f:
        return (0.0, 0.0)

    t_in = min(1.0, (f_idx - trig_f + 1) / max(1.0, float(dur_f)))
    scale = 0.84 + 0.16 * ease_out_back(t_in)
    alpha = min(1.0, (f_idx - trig_f + 1) / max(1.0, min(5.0, dur_f * 0.45)))

    if out_f > 0 and f_idx > out_f:
        t_out = min(1.0, (f_idx - out_f) / max(1.0, float(out_dur_f)))
        fo = 1.0 - ease_out_cubic(t_out)
        alpha *= fo
        scale *= (0.94 + 0.06 * fo)

    return (scale, alpha)


def snappy_prog(
    f_idx: int,
    trig_f: int,
    dur_f: int = 10,
    out_f: int = -1,
    out_dur_f: int = 8,
) -> float:
    """
    V4 Zero-Latency Progress Ramp (`10 frames = 0.167s` @ 60fps) for bare leader labels,
    CAD witness dimensions, motion vector arrows, and checkmarks.
    """
    if f_idx < trig_f:
        return 0.0
    if out_f > 0 and f_idx >= out_f + out_dur_f:
        return 0.0
    p_in = min(1.0, (f_idx - trig_f + 1) / max(1.0, float(dur_f)))
    if out_f > 0 and f_idx > out_f:
        t_out = min(1.0, (f_idx - out_f) / max(1.0, float(out_dur_f)))
        p_in *= (1.0 - ease_out_cubic(t_out))
    return p_in


# ===========================================================================
# PART A: BLENDER 3D WARM-OBSIDIAN STUDIO + 3D->2D PIXEL ANCHOR PROJECTION
# ===========================================================================
def setup_v3_obsidian_studio(bpy_mod, hdri_path: str = "/content/assets_cache/studio_small_09_2k.hdr", seed: int = 42):
    """Configure warm obsidian dark studio backdrop, brushed titanium/steel lighting, and floating golden dust motes."""
    import os
    import random

    scene = bpy_mod.context.scene
    world = scene.world or bpy_mod.data.worlds.new("V3World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    n_out = nt.nodes.new("ShaderNodeOutputWorld")
    n_mix = nt.nodes.new("ShaderNodeMixShader")
    n_cam = nt.nodes.new("ShaderNodeLightPath")
    n_bg_cam = nt.nodes.new("ShaderNodeBackground")
    n_bg_cam.inputs["Color"].default_value = (0.012, 0.009, 0.007, 1.0)  # Deep warm obsidian visible to camera
    n_bg_cam.inputs["Strength"].default_value = 1.0

    n_bg_ref = nt.nodes.new("ShaderNodeBackground")
    n_bg_ref.inputs["Strength"].default_value = 0.55
    if os.path.exists(hdri_path):
        n_env = nt.nodes.new("ShaderNodeTexEnvironment")
        n_env.image = bpy_mod.data.images.load(hdri_path, check_existing=True)
        nt.links.new(n_env.outputs["Color"], n_bg_ref.inputs["Color"])
    else:
        n_bg_ref.inputs["Color"].default_value = (0.18, 0.14, 0.10, 1.0)

    nt.links.new(n_cam.outputs["Is Camera Ray"], n_mix.inputs["Fac"])
    nt.links.new(n_bg_ref.outputs["Background"], n_mix.inputs[1])
    nt.links.new(n_bg_cam.outputs["Background"], n_mix.inputs[2])
    nt.links.new(n_mix.outputs["Shader"], n_out.inputs["Surface"])

    # Warm champagne key rim light + soft neutral fill + cool edge kicker
    lights_spec = [
        ("V3_KeyWarm",  (1.8, -2.2, 2.8), (math.radians(48), 0.0, math.radians(36)),  220.0, (1.00, 0.84, 0.62), 1.8),
        ("V3_RimGold",  (-2.2, 1.8, 2.2), (math.radians(58), 0.0, math.radians(-135)), 180.0, (1.00, 0.76, 0.45), 1.4),
        ("V3_TopFill",  (0.0, -0.6, 3.2), (math.radians(12), 0.0, 0.0),               95.0,  (0.92, 0.94, 1.00), 2.6),
    ]
    for name, loc, rot, energy, col, sz in lights_spec:
        ldata = bpy_mod.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.color = col
        ldata.size = sz
        lobj = bpy_mod.data.objects.new(name, ldata)
        scene.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = rot

    # Subtle warm golden dust motes in deep background volume
    rng = random.Random(seed)
    mat_mote = bpy_mod.data.materials.new("V3_GoldMote")
    mat_mote.use_nodes = True
    bsdf = mat_mote.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.95, 0.68, 0.28, 1.0)
        bsdf.inputs["Emission Color"].default_value = (0.95, 0.68, 0.28, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.85
        bsdf.inputs["Alpha"].default_value = 0.35

    bpy_mod.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.0022, location=(0, 0, -100))
    proto = bpy_mod.context.active_object
    proto.name = "V3_MoteProto"
    bpy_mod.ops.object.shade_smooth()
    proto.data.materials.append(mat_mote)

    for i in range(26):
        inst = proto.copy()
        inst.name = f"V3_Mote_{i:02d}"
        inst.location = (rng.uniform(-1.5, 1.5), rng.uniform(0.8, 2.6), rng.uniform(-0.7, 0.8))
        s = rng.uniform(0.45, 1.15)
        inst.scale = (s, s, s)
        scene.collection.objects.link(inst)


def make_brushed_metal_material(bpy_mod, name: str, color=(0.24, 0.24, 0.25, 1.0), metallic=0.88, roughness=0.34):
    mat = bpy_mod.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.12
    return mat


def import_cad_stl_crisp(
    bpy_mod,
    filepath: str,
    name: str,
    scale: float = 0.01,
    mat=None,
    crease_deg: float = 30.0,
):
    """
    Constitution Pitfall #25 Root-Cause Fix — Crisp CAD Mesh Importer for Blender 4.2+:
    NEVER call naked `bpy.ops.object.shade_smooth()` on CAD `.stl` parts with holes or fillets!
    1. Welds duplicate STL vertices (`remove_doubles`, `1e-5`);
    2. Marks all non-manifold & `>= crease_deg` (`30°`) dihedral edges as sharp (`e.smooth = False`),
       isolating `90°` hole walls and step shoulders from flat faces;
    3. Attaches `WEIGHTED_NORMAL (mode='FACE_AREA', weight=100, keep_sharp=True)` so tangent outer fillets
       never pull or warp flat planar normals (100% eliminates 'crumpled tin-foil' diagonal streaks!).
    """
    import bmesh

    if hasattr(bpy_mod.ops.wm, "stl_import"):
        bpy_mod.ops.wm.stl_import(filepath=filepath)
    else:
        bpy_mod.ops.import_mesh.stl(filepath=filepath)

    obj = bpy_mod.context.selected_objects[0]
    obj.name = name
    obj.scale = (scale, scale, scale)
    obj.rotation_mode = "ZYX"
    bpy_mod.context.view_layer.objects.active = obj
    bpy_mod.ops.object.shade_smooth()

    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    thr = math.radians(crease_deg)
    for edge in bm.edges:
        if (not edge.is_manifold) or edge.calc_face_angle(0.0) >= thr:
            edge.smooth = False
        else:
            edge.smooth = True
    bm.to_mesh(me)
    bm.free()

    mod = obj.modifiers.new(name="V4_WeightedNormal", type="WEIGHTED_NORMAL")
    mod.mode = "FACE_AREA"
    mod.weight = 100
    mod.keep_sharp = True

    if mat is not None:
        me.materials.clear()
        me.materials.append(mat)
    return obj


def project_3d_points_to_pixels(bpy_mod, scene, camera_obj, named_points_3d: Dict[str, Tuple[float, float, float]]) -> Dict[str, Tuple[float, float]]:
    """Project exact 3D world coordinates to (px, py) 1920x1080 top-left pixel coordinates for CAD overlays."""
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector

    w = scene.render.resolution_x
    h = scene.render.resolution_y
    out: Dict[str, Tuple[float, float]] = {}
    for k, pt in named_points_3d.items():
        co_ndc = world_to_camera_view(scene, camera_obj, Vector(pt))
        px = float(co_ndc.x * w)
        py = float((1.0 - co_ndc.y) * h)
        out[k] = (round(px, 2), round(py, 2))
    return out


# ===========================================================================
# PART B: PYCAIRO 60FPS ARGB OVERLAY DRAWING ENGINE
# ===========================================================================
def _rounded_rect(ctx, x: float, y: float, w: float, h: float, r: float):
    r = min(r, w * 0.5, h * 0.5)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def _select_cjk_font(ctx, bold: bool = True, serif: bool = True):
    import cairo
    weight = cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL
    family = "Noto Serif CJK SC" if serif else "Noto Sans CJK SC"
    ctx.select_font_face(family, cairo.FONT_SLANT_NORMAL, weight)


def draw_bare_leader_label(
    ctx,
    target_xy: Tuple[float, float],
    text_xy: Tuple[float, float],
    text: str,
    style: str = "gold",
    font_size: float = FONT_LEADER_L1,
    progress: float = 1.0,
    align: str = "auto",
):
    """
    V4 L1 Borderless Bare Leader Label (70%+ of annotations):
    - 13px diameter glowing gold target dot + 2.6px straight gold line + 40px high-contrast bare text (no capsule box!).
    - Keep text ultra-concise (2~6 chars, e.g. '斜导柱', '锁紧块（铲鸡）', '外凸', '侧孔').
    """
    p = ease_out_cubic(progress)
    if p <= 0.01 or not text:
        return
    font_size = max(32.0, font_size)
    tx, ty = target_xy
    lx, ly = text_xy
    col = COL_GOLD_BRIGHT if style == "gold" else (COL_CORAL_RED if style == "red" else COL_ICE_WHITE)
    line_col = COL_GOLD_MAIN if style == "gold" else col

    ctx.save()
    _select_cjk_font(ctx, bold=True, serif=True)
    ctx.set_font_size(font_size)
    ext = ctx.text_extents(text)

    if align == "auto":
        is_right = lx >= tx
    else:
        is_right = (align == "left")

    draw_x = lx if is_right else (lx - ext.width)
    draw_x = max(36.0, min(1884.0 - ext.width, draw_x))
    draw_y = max(font_size + 18.0, min(870.0, ly))
    anchor_x = (draw_x - 14.0) if is_right else (draw_x + ext.width + 14.0)
    anchor_y = draw_y - ext.height * 0.38

    # 1. Target dot (diameter ~13px + soft outer halo) — zero dead-zone instant lock!
    p_dot = min(1.0, p * 1.8)
    ctx.new_sub_path()
    ctx.arc(tx, ty, (TARGET_DOT_RADIUS + 5.0) * p_dot, 0, 2 * math.pi)
    ctx.set_source_rgba(*line_col, 0.24 * p_dot)
    ctx.fill()
    ctx.new_sub_path()
    ctx.arc(tx, ty, TARGET_DOT_RADIUS * p_dot, 0, 2 * math.pi)
    ctx.set_source_rgba(*col, 0.98 * p_dot)
    ctx.fill()

    # 2. Crisp straight 2.6px leader line
    p_line = min(1.0, p * 1.35)
    ctx.set_line_width(LEADER_LINE_WIDTH)
    ctx.set_source_rgba(*line_col, 0.88 * p_line)
    ctx.move_to(tx, ty)
    ctx.line_to(tx + (anchor_x - tx) * p_line, ty + (anchor_y - ty) * p_line)
    ctx.stroke()

    # 3. High-contrast borderless text with crisp 6.8px dark halo outline — ZERO 0.20 dead-zone!
    import cairo
    ta = min(1.0, p * 1.18)
    ctx.move_to(draw_x, draw_y)
    ctx.text_path(text)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.set_line_width(6.8)
    ctx.set_source_rgba(0.02, 0.02, 0.02, 0.85 * ta)
    ctx.stroke()

    ctx.move_to(draw_x + 2.5, draw_y + 3.0)
    ctx.set_source_rgba(0.0, 0.0, 0.0, 0.88 * ta)
    ctx.show_text(text)
    ctx.move_to(draw_x, draw_y)
    ctx.set_source_rgba(*col, 0.99 * ta)
    ctx.show_text(text)
    ctx.restore()


def draw_pill_badge(
    ctx,
    cx: float,
    cy: float,
    text: str,
    style: str = "gold",
    font_size: float = FONT_CAPSULE_L3,
    scale: float = 1.0,
    alpha: float = 1.0,
    pad_x: float = 30.0,
    pad_y: float = 16.0,
):
    """Sleek frosted capsule pill ('V 24', '±0.15', '≥ 2T + R', '拉成椭圆', '硬约 80 倍')."""
    if alpha <= 0.01 or scale <= 0.01:
        return
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)

    _select_cjk_font(ctx, bold=True)
    ctx.set_font_size(font_size)
    ext = ctx.text_extents(text)
    bw = ext.width + pad_x * 2
    bh = font_size + pad_y * 2
    # Auto-clamp cx/cy so capsule badge never clips screen borders
    half_vis_w = (bw * 0.5) * scale + 22.0
    cx_safe = max(half_vis_w, min(1920.0 - half_vis_w, cx))
    cy_safe = max(96.0, min(872.0, cy))
    ctx.restore()

    ctx.save()
    ctx.translate(cx_safe, cy_safe)
    ctx.scale(scale, scale)
    _select_cjk_font(ctx, bold=True)
    ctx.set_font_size(font_size)
    bx, by = -bw * 0.5, -bh * 0.5

    # Soft outer glow for gold/red pills
    if style in ("gold", "red"):
        glow_col = COL_GOLD_MAIN if style == "gold" else COL_CORAL_RED
        for rad, ga in ((10.0, 0.10), (5.0, 0.18)):
            _rounded_rect(ctx, bx - rad, by - rad, bw + 2 * rad, bh + 2 * rad, (bh + 2 * rad) * 0.5)
            ctx.set_source_rgba(*glow_col, ga * alpha)
            ctx.fill()

    # Frosted dark capsule body
    _rounded_rect(ctx, bx, by, bw, bh, bh * 0.5)
    if style == "gold":
        ctx.set_source_rgba(0.16, 0.12, 0.07, 0.88 * alpha)
    elif style == "red":
        ctx.set_source_rgba(0.18, 0.07, 0.06, 0.88 * alpha)
    else:
        ctx.set_source_rgba(*COL_DARK_PILL, 0.88 * alpha)
    ctx.fill_preserve()

    # 2.3px border (mobile-legible capsule stroke)
    ctx.set_line_width(2.3)
    if style == "gold":
        ctx.set_source_rgba(*COL_GOLD_BORDER, 0.92 * alpha)
    elif style == "red":
        ctx.set_source_rgba(*COL_CORAL_RED, 0.90 * alpha)
    else:
        ctx.set_source_rgba(0.75, 0.74, 0.72, 0.52 * alpha)
    ctx.stroke()

    # Crisp centered text
    tx = -ext.width * 0.5 - ext.x_bearing
    ty = -ext.height * 0.5 - ext.y_bearing
    ctx.move_to(tx, ty)
    if style == "gold":
        ctx.set_source_rgba(*COL_GOLD_BRIGHT, alpha)
    elif style == "red":
        ctx.set_source_rgba(1.0, 0.72, 0.68, alpha)
    else:
        ctx.set_source_rgba(*COL_ICE_WHITE, alpha)
    ctx.show_text(text)
    ctx.restore()


def draw_cad_dimension(
    ctx,
    p1: Tuple[float, float],
    p2: Tuple[float, float],
    offset_vec: Tuple[float, float],
    label: str,
    style: str = "gold",
    progress: float = 1.0,
    pill_offset: Tuple[float, float] = (0.0, -34.0),
    tolerance_zone_px: Optional[Tuple[float, str]] = None,
):
    """
    Architectural CAD witness lines + animated double-headed arrow + capsule pill + optional red tolerance box.
    Matches benchmark screenshots 154_1 (V 24) and 156_1 (±0.15 x 3 -> ±0.45).
    """
    p = ease_out_cubic(progress)
    if p <= 0.01:
        return

    a1 = (p1[0] + offset_vec[0] * p, p1[1] + offset_vec[1] * p)
    a2 = (p2[0] + offset_vec[0] * p, p2[1] + offset_vec[1] * p)

    ctx.save()
    # 1. Dashed witness extension lines
    ctx.set_dash([5.0, 5.0])
    ctx.set_line_width(1.4)
    ctx.set_source_rgba(0.92, 0.90, 0.86, 0.45 * p)
    ctx.move_to(p1[0], p1[1])
    ctx.line_to(a1[0], a1[1])
    ctx.move_to(p2[0], p2[1])
    ctx.line_to(a2[0], a2[1])
    ctx.stroke()
    ctx.set_dash([])

    # 2. Optional translucent coral-red cumulative error zone box (screenshot 156_1)
    if tolerance_zone_px is not None and progress > 0.45:
        zw, ztxt = tolerance_zone_px
        zp = ease_out_cubic((progress - 0.45) / 0.55)
        zh = 36.0
        zx = a2[0] - zw * 0.5 * zp
        zy = a2[1] - zh * 0.5
        _rounded_rect(ctx, zx, zy, zw * zp, zh, 6.0)
        ctx.set_source_rgba(0.86, 0.28, 0.20, 0.34 * zp)
        ctx.fill_preserve()
        ctx.set_line_width(1.5)
        ctx.set_source_rgba(*COL_CORAL_RED, 0.88 * zp)
        ctx.stroke()

        _select_cjk_font(ctx, bold=True)
        ctx.set_font_size(27.0)
        ctx.set_source_rgba(*COL_ICE_WHITE, zp)
        ctx.move_to(zx + zw * zp + 14.0, a2[1] + 9.0)
        ctx.show_text(ztxt)

    # 3. Animated double-arrow dimension span expanding from midpoint
    mx, my = (a1[0] + a2[0]) * 0.5, (a1[1] + a2[1]) * 0.5
    s1 = (mx + (a1[0] - mx) * p, my + (a1[1] - my) * p)
    s2 = (mx + (a2[0] - mx) * p, my + (a2[1] - my) * p)

    line_col = COL_GOLD_MAIN if style == "gold" else COL_ICE_WHITE
    ctx.set_line_width(2.2)
    ctx.set_source_rgba(*line_col, 0.95 * p)
    ctx.move_to(s1[0], s1[1])
    ctx.line_to(s2[0], s2[1])
    ctx.stroke()

    # Arrowheads
    dx, dy = s2[0] - s1[0], s2[1] - s1[1]
    dist = math.hypot(dx, dy)
    if dist > 20.0:
        ux, uy = dx / dist, dy / dist
        nx, ny = -uy, ux
        ah, aw = 11.0, 4.6
        for tip, sgn in ((s1, 1.0), (s2, -1.0)):
            ctx.move_to(tip[0], tip[1])
            ctx.line_to(tip[0] + sgn * ux * ah + nx * aw, tip[1] + sgn * uy * ah + ny * aw)
            ctx.line_to(tip[0] + sgn * ux * ah - nx * aw, tip[1] + sgn * uy * ah - ny * aw)
            ctx.close_path()
            ctx.fill()

    # 4. Frosted capsule pill label — pre-formed 0.84 -> 1.00 snappy pop with zero 0.25 dead-zone!
    if label and progress > 0.04:
        t_lbl = min(1.0, (progress - 0.04) / 0.76)
        ps = 0.84 + 0.16 * ease_out_back(t_lbl)
        draw_pill_badge(ctx, mx + pill_offset[0], my + pill_offset[1], label, style=style, scale=ps, alpha=min(1.0, p * 1.45))
    ctx.restore()


def draw_glowing_arc(
    ctx,
    center: Tuple[float, float],
    radius: float,
    deg_start: float,
    deg_end: float,
    style: str = "gold",
    progress: float = 1.0,
    tangent_boundaries: bool = True,
):
    """
    Geometry-locked luminous arc right on the 3D cutaway fillet (screenshots 154_1 & 159_1),
    with optional white dashed tangent boundary ticks separating straight flange vs. bend arc.
    """
    p = ease_out_cubic(progress)
    if p <= 0.01:
        return
    a0 = math.radians(deg_start)
    a1 = math.radians(deg_start + (deg_end - deg_start) * p)
    col = COL_GOLD_MAIN if style == "gold" else COL_CORAL_RED
    core = COL_GOLD_BRIGHT if style == "gold" else (1.0, 0.75, 0.70)

    ctx.save()
    import cairo
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)

    # Multi-pass soft bloom + crisp luminous core
    for lw, ga in ((18.0, 0.12), (10.0, 0.26), (5.0, 0.65)):
        ctx.new_sub_path()
        ctx.set_line_width(lw)
        ctx.set_source_rgba(*col, ga * p)
        if a1 >= a0:
            ctx.arc(center[0], center[1], radius, a0, a1)
        else:
            ctx.arc_negative(center[0], center[1], radius, a0, a1)
        ctx.stroke()

    ctx.new_sub_path()
    ctx.set_line_width(2.8)
    ctx.set_source_rgba(*core, 0.98 * p)
    if a1 >= a0:
        ctx.arc(center[0], center[1], radius, a0, a1)
    else:
        ctx.arc_negative(center[0], center[1], radius, a0, a1)
    ctx.stroke()

    if tangent_boundaries and progress > 0.5:
        tp = min(1.0, (progress - 0.5) / 0.4)
        ctx.set_dash([5.0, 5.0])
        ctx.set_line_width(1.4)
        ctx.set_source_rgba(0.95, 0.95, 0.93, 0.62 * tp)
        for ang in (math.radians(deg_start), math.radians(deg_end)):
            ux, uy = math.cos(ang), math.sin(ang)
            ctx.move_to(center[0] + ux * (radius - 36.0), center[1] + uy * (radius - 36.0))
            ctx.line_to(center[0] + ux * (radius + 44.0), center[1] + uy * (radius + 44.0))
        ctx.stroke()
    ctx.restore()


def draw_glowing_ring(ctx, center: Tuple[float, float], rx: float, ry: float, style: str = "gold", alpha: float = 1.0):
    """Luminous ellipse/circle highlight around 3D holes or contact points (screenshot 155_1: 拉成椭圆 vs ≥ 2T + R)."""
    if alpha <= 0.01:
        return
    col = COL_GOLD_MAIN if style == "gold" else COL_CORAL_RED
    core = COL_GOLD_BRIGHT if style == "gold" else (1.0, 0.68, 0.62)
    ctx.save()
    ctx.translate(center[0], center[1])
    ctx.scale(rx, ry)
    for lw, ga in ((9.0 / max(rx, 1.0), 0.16), (4.5 / max(rx, 1.0), 0.38)):
        ctx.new_sub_path()
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        ctx.set_line_width(lw)
        ctx.set_source_rgba(*col, ga * alpha)
        ctx.stroke()
    ctx.new_sub_path()
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.set_line_width(2.2 / max(rx, 1.0))
    ctx.set_source_rgba(*core, 0.96 * alpha)
    ctx.stroke()
    ctx.restore()


def draw_checkmark(ctx, cx: float, cy: float, size: float = 26.0, progress: float = 1.0):
    """Animated golden ✓ checkmark for the optimal case in dual-case comparisons (pre-formed crisp stamp)."""
    if progress <= 0.01:
        return
    p_sc = 0.76 + 0.24 * ease_out_back(progress)
    p_al = min(1.0, ease_out_cubic(progress) * 1.45)
    import cairo
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(p_sc, p_sc)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    for lw, ga in ((9.0, 0.18 * p_al), (3.6, 0.98 * p_al)):
        ctx.move_to(-size * 0.45, size * 0.02)
        ctx.line_to(-size * 0.10, size * 0.36)
        ctx.line_to(size * 0.50, -size * 0.36)
        ctx.set_line_width(lw)
        ctx.set_source_rgba(*(COL_GOLD_MAIN if lw > 5 else COL_GOLD_BRIGHT), ga)
        ctx.stroke()
    ctx.restore()


def draw_chapter_hud(ctx, layer_idx: int, total_layers: int, title_cn: str, sub_en: str = ""):
    """Top-right borderless mobile-legible progress dots + layer title ('••••◦  第 4 层 / 怎么折准', 30px / 27px)."""
    ctx.save()
    right_x = 1864.0
    top_y = 58.0

    _select_cjk_font(ctx, bold=True, serif=False)
    ctx.set_font_size(FONT_HUD_LAYER)
    layer_txt = f"第 {layer_idx} 层"
    ext_l = ctx.text_extents(layer_txt)
    ctx.move_to(right_x - ext_l.width + 2.0, top_y + 2.0)
    ctx.set_source_rgba(0.0, 0.0, 0.0, 0.75)
    ctx.show_text(layer_txt)
    ctx.set_source_rgba(*COL_GOLD_BRIGHT, 0.96)
    ctx.move_to(right_x - ext_l.width, top_y)
    ctx.show_text(layer_txt)

    # Progress dots to the left of "第 X 层" (diameter 10~12px)
    dot_start_x = right_x - ext_l.width - 22.0
    for i in range(total_layers, 0, -1):
        dx = dot_start_x - (total_layers - i) * 18.0
        r_dot = 5.8 if i == layer_idx else 4.6
        ctx.new_sub_path()
        ctx.arc(dx, top_y - 9.5, r_dot, 0, 2 * math.pi)
        if i <= layer_idx:
            ctx.set_source_rgba(*(COL_GOLD_BRIGHT if i == layer_idx else COL_GOLD_MAIN), 0.96)
        else:
            ctx.set_source_rgba(0.55, 0.52, 0.48, 0.45)
        ctx.fill()

    _select_cjk_font(ctx, bold=True, serif=False)
    ctx.set_font_size(FONT_HUD_TITLE)
    ext_t = ctx.text_extents(title_cn)
    ctx.move_to(right_x - ext_t.width + 2.0, top_y + 38.0)
    ctx.set_source_rgba(0.0, 0.0, 0.0, 0.75)
    ctx.show_text(title_cn)
    ctx.set_source_rgba(*COL_ICE_WHITE, 0.92)
    ctx.move_to(right_x - ext_t.width, top_y + 36.0)
    ctx.show_text(title_cn)

    if sub_en:
        _select_cjk_font(ctx, bold=False, serif=False)
        ctx.set_font_size(22.0)
        ext_e = ctx.text_extents(sub_en)
        ctx.set_source_rgba(*COL_MUTED_GRAY, 0.82)
        ctx.move_to(right_x - ext_e.width, top_y + 64.0)
        ctx.show_text(sub_en)
    ctx.restore()


def draw_punchline_subtitle(ctx, cn_line: str, en_line: str = "", gold_emphasis: bool = False, alpha: float = 1.0):
    """V4 Mobile-First Bottom Subtitle: borderless 92px Bold Serif single-line caption (5~14 chars) with tight dark shadow."""
    if alpha <= 0.01 or not cn_line:
        return
    import cairo
    ctx.save()
    _select_cjk_font(ctx, bold=True, serif=True)
    fsize = (FONT_SUBTITLE_DUAL if en_line else FONT_SUBTITLE_SINGLE) + (2.0 if gold_emphasis else 0.0)
    ctx.set_font_size(fsize)
    ext = ctx.text_extents(cn_line)
    if ext.width > 1760.0:
        fsize *= 1760.0 / ext.width
        ctx.set_font_size(fsize)
        ext = ctx.text_extents(cn_line)
    x = 960.0 - ext.width * 0.5 - ext.x_bearing
    y = 958.0 if en_line else 1004.0

    # Soft dark legibility shadow (no wide black dock box!)
    ctx.move_to(x + 3.0, y + 4.0)
    ctx.set_source_rgba(0.0, 0.0, 0.0, 0.82 * alpha)
    ctx.show_text(cn_line)

    ctx.move_to(x, y)
    if gold_emphasis:
        grad = cairo.LinearGradient(0, y - fsize, 0, y + 8.0)
        grad.add_color_stop_rgba(0.0, 1.00, 0.90, 0.65, alpha)
        grad.add_color_stop_rgba(1.0, 0.92, 0.62, 0.24, alpha)
        ctx.set_source(grad)
    else:
        ctx.set_source_rgba(*COL_ICE_WHITE, 0.98 * alpha)
    ctx.show_text(cn_line)

    if en_line:
        _select_cjk_font(ctx, bold=True, serif=False)
        ctx.set_font_size(34.0)
        ext_e = ctx.text_extents(en_line)
        if ext_e.width > 1760.0:
            ctx.set_font_size(34.0 * 1760.0 / ext_e.width)
            ext_e = ctx.text_extents(en_line)
        ex = 960.0 - ext_e.width * 0.5 - ext_e.x_bearing
        ey = y + 48.0
        ctx.move_to(ex + 2.0, ey + 3.0)
        ctx.set_source_rgba(0.0, 0.0, 0.0, 0.78 * alpha)
        ctx.show_text(en_line)
        ctx.move_to(ex, ey)
        ctx.set_source_rgba(0.90, 0.88, 0.84, 0.92 * alpha)
        ctx.show_text(en_line)
    ctx.restore()
