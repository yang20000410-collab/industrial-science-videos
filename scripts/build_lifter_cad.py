# -*- coding: utf-8 -*-
"""
《模具设计中的斜顶原理》（注塑模具斜顶 / Angled Lifter 脱内扣原理）
Precision CadQuery 2.8 B-Rep 3D CAD Generator + 480-Pose python-fcl Zero-Collision Auditor
- Scale: 1.0 CadQuery unit = 10.0 mm (H_max = 3.00 units = 30.0 mm, theta = 10 deg, S = 5.29 mm)
- Front 180-deg clear cutaway at y = 0 (all solids occupy y >= 0, zero foreground occlusion)
- Exports high-precision B-Rep .glb parts to /content/ep_test_lifter_60s/models/
- Audits 480 continuous kinematic poses via python-fcl (asserts violation_count == 0)
"""
import json
import math
import time
from pathlib import Path
import numpy as np
import cadquery as cq
import trimesh
import fcl

PROJ = Path("/content/ep_test_lifter_60s")
MODELS_DIR = PROJ / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)
t0 = time.time()

THETA_DEG = 10.0
TAN10 = math.tan(math.radians(THETA_DEG))
THETA_STEEP_DEG = 22.0
TAN22 = math.tan(math.radians(THETA_STEEP_DEG))
H_MAX = 3.00  # 30.0 mm ejection stroke -> S = 30 * tan(10 deg) = 5.290 mm > 4.0 mm undercut


def cq_to_trimesh(shape, tol=0.015, ang=0.05):
    """High-precision B-Rep tessellation (Constitution Section 4.3: tol=0.015, ang=0.05)."""
    verts, tris = shape.val().tessellate(tol, ang)
    v = np.array([[p.x, p.y, p.z] for p in verts], dtype=np.float64)
    f = np.array(tris, dtype=np.int32)
    return trimesh.Trimesh(vertices=v, faces=f, process=False)


def export_glb(name: str, shape, tol=0.015, ang=0.05):
    mesh = cq_to_trimesh(shape, tol=tol, ang=ang)
    out_p = MODELS_DIR / f"{name}.glb"
    mesh.export(str(out_p))
    bb = shape.val().BoundingBox()
    print(
        f"  GLB_OK: {name:24s} | verts={len(mesh.vertices):6d} tris={len(mesh.faces):6d} "
        f"| X[{bb.xmin:5.2f},{bb.xmax:5.2f}] Y[{bb.ymin:4.2f},{bb.ymax:4.2f}] Z[{bb.zmin:5.2f},{bb.zmax:5.2f}] "
        f"| {out_p.stat().st_size / 1024:6.1f} KB",
        flush=True,
    )
    return mesh


def extrude_xz_y(pts_xz, y0: float, y1: float):
    """
    Extrude a closed 2D polygon in global XZ along global +Y from y0 to y1 (y1 > y0).
    CadQuery Workplane('XZ') normal is (0, -1, 0), so offset=-y1 places the sketch at y=+y1,
    and extrude(y1 - y0) sweeps in -Y down to y=y0. Verified via BoundingBox assertion!
    """
    assert y1 > y0, f"Expected y1 > y0, got {y0}..{y1}"
    wp = cq.Workplane("XZ").workplane(offset=-y1).polyline(pts_xz).close().extrude(y1 - y0)
    bb = wp.val().BoundingBox()
    assert abs(bb.ymin - y0) < 1e-3 and abs(bb.ymax - y1) < 1e-3, (
        f"Y-extrusion mismatch: expected [{y0}, {y1}], got [{bb.ymin}, {bb.ymax}]"
    )
    return wp


def box_xyz(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float):
    """Create an axis-aligned B-Rep box spanning exact global [x0,x1] x [y0,y1] x [z0,z1]."""
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
    return cq.Workplane("XY").workplane(offset=cz).center(cx, cy).box(dx, dy, dz, centered=(True, True, True))


def build_bvh(mesh: trimesh.Trimesh):
    bvh = fcl.BVHModel()
    bvh.beginModel(len(mesh.vertices), len(mesh.faces))
    bvh.addSubModel(mesh.vertices.astype(np.float64), mesh.faces.astype(np.int32))
    bvh.endModel()
    return bvh


meshes = {}
print("=== Building Injection Mold Angled Lifter B-Rep Parts (CadQuery 2.8) ===", flush=True)

# ----------------------------------------------------------------------
# 1. plastic_part: Teal molded enclosure box (180-deg front cutaway y in [0, 4.0])
#    - Outer box: x in [-5.5, +5.5], z in [0.0, 4.2], y in [0.0, 4.0], 4.0 mm wall thickness
#    - Left inner undercut hook: protrudes +4.0 mm inward from x=-5.1 to x=-4.7 at z in [1.6, 2.4], y in [0.0, 2.0]
# ----------------------------------------------------------------------
outer_box = box_xyz(-5.50, 5.50, 0.00, 4.00, 0.00, 4.20)
inner_cav = box_xyz(-5.10, 5.10, -0.20, 3.60, -0.20, 3.80)
undercut_hook = box_xyz(-5.15, -4.70, 0.00, 2.00, 1.60, 2.40)
plastic_part = outer_box.cut(inner_cav).union(undercut_hook)
# Crisp subtle chamfer on top outer rim for industrial look
plastic_part = plastic_part.edges(">Z").chamfer(0.06)
meshes["plastic_part"] = export_glb("plastic_part", plastic_part)

# ----------------------------------------------------------------------
# 2. angled_lifter: Warm copper-bronze Angled Lifter Rod + Head (exact theta = 10 deg)
#    - Right face runs continuously at exact 10 deg: x_right(z) = -3.30 + z * tan(10 deg)
#    - Rod spans z in [-6.40, 0.03] with horizontal width 1.10 (11.0 mm)
#    - Head spans z in [0.03, 3.77], forming the 4.0 mm undercut notch on its left face
#    - Y depth: [0.00, 2.20] (wider than the 2.00 undercut hook, flush at y = 0 cutaway)
# ----------------------------------------------------------------------
z_rod_bot = -6.40
z_head_bot = 0.03
z_head_top = 3.77
lifter_pts = [
    (-4.40 + z_rod_bot * TAN10, z_rod_bot),
    (-3.30 + z_rod_bot * TAN10, z_rod_bot),
    (-3.30 + z_head_top * TAN10, z_head_top),
    (-5.07, z_head_top),
    (-5.07, 2.43),
    (-4.67, 2.43),
    (-4.67, 1.57),
    (-5.07, 1.57),
    (-5.07, z_head_bot),
    (-4.40 + z_head_bot * TAN10, z_head_bot),
]
angled_lifter = extrude_xz_y(lifter_pts, 0.00, 2.20)
meshes["angled_lifter"] = export_glb("angled_lifter", angled_lifter)

# ----------------------------------------------------------------------
# 3. core_mold: Cool mid-grey Moving Half Core (B-Plate + Core Boss, 180-deg front cutaway)
#    - Base plate: x in [-7.60, +7.60], z in [-3.20, -0.02], y in [0.00, 4.40] (0.2 mm FCL parting gap below z=0)
#    - Core boss:  x in [-5.07, +5.07], z in [-0.02, 3.77], y in [0.00, 3.57]
#    - Cuts: (a) Upper lifter pocket (x <= -3.26 + z*tan10, y <= 2.24)
#            (b) 10-deg inclined guide channel through base plate (0.4 mm clearance on both sides)
#            (c) Vertical ejector pin hole at (x=+3.20, y=1.20, r=0.36)
#    - Plus two Beat 4B variants (core_mold_rib_bad / core_mold_rib_safe) with front-visible rib slots!
# ----------------------------------------------------------------------
core_base = box_xyz(-7.60, 7.60, 0.00, 4.40, -3.20, -0.02)
core_boss = box_xyz(-5.07, 5.07, 0.00, 3.57, -0.02, 3.77)
core_solid = core_base.union(core_boss)

# Cut (a): upper lifter head pocket
upper_pocket_pts = [
    (-5.60, -0.02),
    (-3.26 + (-0.02) * TAN10, -0.02),
    (-3.26 + 3.90 * TAN10, 3.90),
    (-5.60, 3.90),
]
cut_upper_pocket = extrude_xz_y(upper_pocket_pts, -0.10, 2.24)

# Cut (b): 10-deg inclined guide channel through moving core base
guide_slot_pts = [
    (-4.44 + (-3.30) * TAN10, -3.30),
    (-3.26 + (-3.30) * TAN10, -3.30),
    (-3.26 + 0.05 * TAN10, 0.05),
    (-4.44 + 0.05 * TAN10, 0.05),
]
cut_guide_slot = extrude_xz_y(guide_slot_pts, -0.10, 2.24)

# Cut (c): vertical ejector pin through-hole on right side
cut_pin_r = cq.Workplane("XY").workplane(offset=-3.40).center(3.20, 1.20).circle(0.36).extrude(7.40)

core_mold = core_solid.cut(cut_upper_pocket).cut(cut_guide_slot).cut(cut_pin_r)
meshes["core_mold"] = export_glb("core_mold", core_mold)

# Beat 4B variants with front-open rib pockets so internal rib is 100% visible at y = 0 cutaway!
cut_rib_bad = box_xyz(-2.39, -2.01, -0.10, 2.04, 1.76, 3.90)
cut_rib_safe = box_xyz(-0.79, -0.41, -0.10, 2.04, 1.76, 3.90)
meshes["core_mold_rib_bad"] = export_glb("core_mold_rib_bad", core_mold.cut(cut_rib_bad))
meshes["core_mold_rib_safe"] = export_glb("core_mold_rib_safe", core_mold.cut(cut_rib_safe))

# ----------------------------------------------------------------------
# 4. core_mold_straight: Opening Hook Counter-Example Fixed Core (NO angled lifter!)
#    Solid steel occupies z in [2.43, 3.77] directly ABOVE the plastic undercut,
#    physically locking straight vertical ejection!
# ----------------------------------------------------------------------
cut_hook_recess = box_xyz(-5.20, -4.67, -0.10, 2.04, 1.57, 2.43)
cut_pin_l = cq.Workplane("XY").workplane(offset=-3.40).center(-1.80, 1.20).circle(0.36).extrude(7.40)
core_mold_straight = core_solid.cut(cut_hook_recess).cut(cut_pin_r).cut(cut_pin_l)
meshes["core_mold_straight"] = export_glb("core_mold_straight", core_mold_straight)

# ----------------------------------------------------------------------
# 5. cavity_mold: Warm grey-brown Stationary Cavity Half (Front Mold, 180-deg front cutaway)
#    Opens straight upward (+Z) cleanly clear of the plastic box before ejection begins!
# ----------------------------------------------------------------------
cav_outer = box_xyz(-7.60, 7.60, 0.00, 4.40, 0.03, 6.20)
cav_inner = box_xyz(-5.53, 5.53, -0.20, 4.03, -0.10, 4.23)
cavity_mold = cav_outer.cut(cav_inner).edges(">Z").chamfer(0.10)
meshes["cavity_mold"] = export_glb("cavity_mold", cavity_mold)

# ----------------------------------------------------------------------
# 6. ejector_plate: Steel blue-grey Upper + Lower Ejector Retainer Plates with open T-Slot
#    - Spans z in [-8.50, -6.60] at H = 0 (at H = 3.00 reaches -3.60, 4.0 mm below core base -3.20)
#    - Machined horizontal T-slot visible from front y = 0 so T-slider lateral glide is unmistakable
#    - Crisp recessed parting groove at z = -7.60 distinguishing upper & lower ejector plates
# ----------------------------------------------------------------------
ej_block = box_xyz(-7.60, 7.60, 0.00, 4.40, -8.50, -6.60)
t_slot_neck = box_xyz(-6.70, -2.90, -0.10, 2.35, -7.05, -6.50)
t_slot_wide = box_xyz(-6.90, -2.70, -0.10, 2.35, -7.56, -7.05)
plate_seam_front = box_xyz(-7.70, 7.70, -0.10, 0.08, -7.65, -7.57)
plate_seam_left = box_xyz(-7.70, -7.52, -0.10, 4.50, -7.65, -7.57)
plate_seam_right = box_xyz(7.52, 7.70, -0.10, 4.50, -7.65, -7.57)
ejector_plate = (
    ej_block
    .cut(t_slot_neck)
    .cut(t_slot_wide)
    .cut(plate_seam_front)
    .cut(plate_seam_left)
    .cut(plate_seam_right)
)
meshes["ejector_plate"] = export_glb("ejector_plate", ejector_plate)

# ----------------------------------------------------------------------
# 7. t_slider_shoe: Bright steel-blue T-Slot Guide Block riding horizontally in ejector_plate
#    Centered on lifter rod bottom x_c0 = (-5.5285 + -4.4285)/2 = -4.9785
# ----------------------------------------------------------------------
x_c0 = 0.5 * ((-4.40 + z_rod_bot * TAN10) + (-3.30 + z_rod_bot * TAN10))
t_shoe_pts = [
    (x_c0 - 0.86, -7.52),
    (x_c0 + 0.86, -7.52),
    (x_c0 + 0.86, -7.09),
    (x_c0 + 0.62, -7.09),
    (x_c0 + 0.62, -6.43),
    (x_c0 - 0.62, -6.43),
    (x_c0 - 0.62, -7.09),
    (x_c0 - 0.86, -7.09),
]
t_slider_shoe = extrude_xz_y(t_shoe_pts, 0.02, 2.22)
meshes["t_slider_shoe"] = export_glb("t_slider_shoe", t_slider_shoe)

# ----------------------------------------------------------------------
# 8. ejector_pin & ejector_pin_left: Standard vertical cylindrical ejector pins
#    Anchored to upper ejector plate (z = -6.56) pushing plastic box ceiling (z = 3.76) strictly +Z!
# ----------------------------------------------------------------------
ejector_pin = cq.Workplane("XY").workplane(offset=-6.56).center(3.20, 1.20).circle(0.32).extrude(10.32)
meshes["ejector_pin"] = export_glb("ejector_pin", ejector_pin)

ejector_pin_left = cq.Workplane("XY").workplane(offset=-6.56).center(-1.80, 1.20).circle(0.32).extrude(10.32)
meshes["ejector_pin_left"] = export_glb("ejector_pin_left", ejector_pin_left)

# ----------------------------------------------------------------------
# 9. conflict_rib: Internal strengthening rib for Beat 4B rib-crash vs clearance demo
#    Flush at y = 0.00..2.00 so it is 100% visible on the front cutaway section!
#    Sits at x in [-2.35, -2.05], z in [1.80, 3.77] (right in the 5.3 mm lifter sweep path!)
#    In the cleared state, shifts +1.60 rightward to x in [-0.75, -0.45] with zero interference!
# ----------------------------------------------------------------------
conflict_rib = box_xyz(-2.35, -2.05, 0.00, 2.00, 1.80, 3.77)
meshes["conflict_rib"] = export_glb("conflict_rib", conflict_rib)

# ----------------------------------------------------------------------
# 10. lifter_seam_patch + Whole Intact Flipped-Inspection Box (P2-3: 100% smooth outer walls, ZERO cutaway ambiguity!)
#     - plastic_part_whole: exact same teal enclosure with ALL 4 outer walls smooth & intact (x[-5.5,5.5], y[-3.6,3.6], z[0,4.2])
#       flipped open-side-UP in Beat 4C (52.5-55.7s) so viewer sees spotless outer walls + inner undercut + inner gold seam!
#     - lifter_seam_whole: gold rectangular witness seam resting cleanly on the inside floor/ceiling (z in [3.74, 3.79])
# ----------------------------------------------------------------------
seam_outer = box_xyz(-5.06, -2.64, 0.04, 2.20, 3.74, 3.79)
seam_inner = box_xyz(-4.90, -2.80, 0.18, 2.04, 3.70, 3.83)
lifter_seam_patch = seam_outer.cut(seam_inner)
meshes["lifter_seam_patch"] = export_glb("lifter_seam_patch", lifter_seam_patch)

whole_outer = box_xyz(-5.50, 5.50, -3.60, 3.60, 0.00, 4.20)
whole_inner = box_xyz(-5.10, 5.10, -3.20, 3.20, -0.20, 3.80)
whole_hook = box_xyz(-5.15, -4.70, -1.20, 1.20, 1.60, 2.40)
plastic_part_whole = whole_outer.cut(whole_inner).union(whole_hook).edges(">Z").chamfer(0.06)
meshes["plastic_part_whole"] = export_glb("plastic_part_whole", plastic_part_whole)

seam_w_outer = box_xyz(-5.06, -2.64, -1.30, 1.30, 3.74, 3.79)
seam_w_inner = box_xyz(-4.88, -2.82, -1.12, 1.12, 3.70, 3.83)
lifter_seam_whole = seam_w_outer.cut(seam_w_inner)
meshes["lifter_seam_whole"] = export_glb("lifter_seam_whole", lifter_seam_whole)

# ----------------------------------------------------------------------
# 11. Side-by-side Angle Boundary Demo Twins (Beat 4A: 10 deg healthy vs 22 deg steep binding!)
#     Identical compact core blocks & lifter proportions centered around local x = 0 so comparison is fair!
# ----------------------------------------------------------------------
def make_angle_demo_pair(angle_deg: float, suffix: str):
    ta = math.tan(math.radians(angle_deg))
    # Core guide block: x in [-3.1, +3.1], z in [-3.0, -0.02], y in [0.0, 2.4]
    cb = box_xyz(-3.10, 3.10, 0.00, 2.40, -3.00, -0.02)
    # Slanted through-channel centered at (x=0, z=-1.5), horizontal width 1.08
    ch_pts = [
        (-0.54 + (-3.10 + 1.50) * ta, -3.10),
        (0.54 + (-3.10 + 1.50) * ta, -3.10),
        (0.54 + (0.10 + 1.50) * ta, 0.10),
        (-0.54 + (0.10 + 1.50) * ta, 0.10),
    ]
    core_demo = cb.cut(extrude_xz_y(ch_pts, -0.10, 1.74))
    # Matching angled lifter rod (width 1.00, 0.04 clearance each side) + compact head (z in [0.03, 2.20])
    z_b, z_m, z_t = -5.40, 0.03, 2.20
    lf_pts = [
        (-0.50 + (z_b + 1.50) * ta, z_b),
        (0.50 + (z_b + 1.50) * ta, z_b),
        (0.50 + (z_t + 1.50) * ta, z_t),
        (-1.15 + (0.0 + 1.50) * ta, z_t),
        (-1.15 + (0.0 + 1.50) * ta, 1.38),
        (-0.82 + (0.0 + 1.50) * ta, 1.38),
        (-0.82 + (0.0 + 1.50) * ta, 0.72),
        (-1.15 + (0.0 + 1.50) * ta, 0.72),
        (-1.15 + (0.0 + 1.50) * ta, z_m),
        (-0.50 + (z_m + 1.50) * ta, z_m),
    ]
    lifter_demo = extrude_xz_y(lf_pts, 0.00, 1.70)
    meshes[f"core_demo_{suffix}"] = export_glb(f"core_demo_{suffix}", core_demo)
    meshes[f"lifter_demo_{suffix}"] = export_glb(f"lifter_demo_{suffix}", lifter_demo)


make_angle_demo_pair(THETA_DEG, "10deg")
make_angle_demo_pair(THETA_STEEP_DEG, "22deg")

print(f"All {len(meshes)} B-Rep GLBs exported in {time.time() - t0:.2f}s!", flush=True)

# ----------------------------------------------------------------------
# Constitution Gate 1: 480-Pose Continuous Kinematic python-fcl Collision Audit!
# ----------------------------------------------------------------------
print("=== Running Pre-Built BVH python-fcl 480-Pose Zero-Collision Audit ===", flush=True)
t_fcl = time.time()
bvhs = {k: build_bvh(m) for k, m in meshes.items()}
EYE3 = np.eye(3, dtype=np.float64)


def collides(k1: str, p1, k2: str, p2) -> bool:
    o1 = fcl.CollisionObject(bvhs[k1], fcl.Transform(EYE3, np.array(p1, dtype=np.float64)))
    o2 = fcl.CollisionObject(bvhs[k2], fcl.Transform(EYE3, np.array(p2, dtype=np.float64)))
    req = fcl.CollisionRequest()
    res = fcl.CollisionResult()
    return fcl.collide(o1, o2, req, res) > 0


violations = []

# Group 1 (240 poses): Full angled lifter ejection cycle H in [0.00, 3.00] (0..30.0 mm)
# Plus post-ejection vertical part release verification (plastic lifts +1.40 past retracted lifter!)
for i in range(240):
    if i < 200:
        h = H_MAX * (i / 199.0)
        s = h * TAN10
        lift_extra = 0.0
    else:
        h = H_MAX
        s = H_MAX * TAN10
        lift_extra = 1.40 * ((i - 199) / 40.0)

    p_core = [0.0, 0.0, 0.0]
    p_cav = [0.0, 0.0, 9.60]
    p_part = [0.0, 0.0, h + lift_extra]
    p_lifter = [s, 0.0, h]
    p_ej = [0.0, 0.0, h]
    p_shoe = [s, 0.0, h]
    p_pin = [0.0, 0.0, h]

    checks = [
        ("core_vs_lifter", "core_mold", p_core, "angled_lifter", p_lifter),
        ("core_vs_part", "core_mold", p_core, "plastic_part", p_part),
        ("part_vs_lifter", "plastic_part", p_part, "angled_lifter", p_lifter),
        ("core_vs_ejplate", "core_mold", p_core, "ejector_plate", p_ej),
        ("core_vs_pin", "core_mold", p_core, "ejector_pin", p_pin),
        ("ejplate_vs_shoe", "ejector_plate", p_ej, "t_slider_shoe", p_shoe),
        ("lifter_vs_shoe", "angled_lifter", p_lifter, "t_slider_shoe", p_shoe),
        ("part_vs_pin", "plastic_part", p_part, "ejector_pin", p_pin),
        ("cavity_vs_part", "cavity_mold", p_cav, "plastic_part", p_part),
    ]
    for label, k1, pos1, k2, pos2 in checks:
        if collides(k1, pos1, k2, pos2):
            violations.append({"group": 1, "pose": i, "pair": label, "h": round(h, 4), "s": round(s, 4)})

# Group 2 (80 poses): Mold opening daylight stroke (cavity lifts 0.0 -> 9.60 while H = 0)
for i in range(80):
    dz = 9.60 * (i / 79.0)
    if collides("cavity_mold", [0.0, 0.0, dz], "plastic_part", [0.0, 0.0, 0.0]):
        violations.append({"group": 2, "pose": i, "pair": "cavity_vs_part_open", "dz": round(dz, 4)})
    if collides("cavity_mold", [0.0, 0.0, dz], "core_mold", [0.0, 0.0, 0.0]):
        violations.append({"group": 2, "pose": i, "pair": "cavity_vs_core_open", "dz": round(dz, 4)})

# Group 3 (80 poses): Relocated/cleared internal rib (+1.60 rightward) vs angled lifter & core across full H = 0..3.00
for i in range(80):
    h = H_MAX * (i / 79.0)
    s = h * TAN10
    p_rib_safe = [1.60, 0.0, h]
    if collides("angled_lifter", [s, 0.0, h], "conflict_rib", p_rib_safe):
        violations.append({"group": 3, "pose": i, "pair": "lifter_vs_safe_rib", "h": round(h, 4)})
    if collides("plastic_part", [0.0, 0.0, h], "conflict_rib", p_rib_safe):
        violations.append({"group": 3, "pose": i, "pair": "part_vs_safe_rib", "h": round(h, 4)})
    if collides("core_mold_rib_safe", [0.0, 0.0, 0.0], "conflict_rib", p_rib_safe):
        violations.append({"group": 3, "pose": i, "pair": "core_vs_safe_rib", "h": round(h, 4)})

# Group 4 (80 poses): Side-by-side Angle Boundary Demo Twins (10 deg & 22 deg guide clearance)
for i in range(80):
    h10 = 2.00 * (i / 79.0)
    h22 = 1.40 * (i / 79.0)
    if collides("core_demo_10deg", [0.0, 0.0, 0.0], "lifter_demo_10deg", [h10 * TAN10, 0.0, h10]):
        violations.append({"group": 4, "pose": i, "pair": "demo_10deg", "h": round(h10, 4)})
    if collides("core_demo_22deg", [0.0, 0.0, 0.0], "lifter_demo_22deg", [h22 * TAN22, 0.0, h22]):
        violations.append({"group": 4, "pose": i, "pair": "demo_22deg", "h": round(h22, 4)})

audit = {
    "episode": "ep_test_lifter_60s",
    "topic": "模具设计中的斜顶原理 (Angled Lifter)",
    "theta_deg": THETA_DEG,
    "h_max_mm": round(H_MAX * 10.0, 2),
    "s_max_mm": round(H_MAX * 10.0 * TAN10, 3),
    "undercut_mm": 4.0,
    "safety_margin_mm": round(H_MAX * 10.0 * TAN10 - 4.0, 3),
    "parts": len(meshes),
    "poses_audited": 480,
    "violation_count": len(violations),
    "violations": violations[:20],
    "status": "PASS" if len(violations) == 0 else "FAIL",
    "fcl_seconds": round(time.time() - t_fcl, 3),
}
(PROJ / "fcl_audit_lifter.json").write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
print(
    f"FCL AUDIT RESULT: parts={audit['parts']}, poses=480, "
    f"violation_count={audit['violation_count']}, status={audit['status']} ({audit['fcl_seconds']:.2f}s)",
    flush=True,
)
assert len(violations) == 0, f"GATE 1 FCL COLLISION FAILURE: {violations[:10]}"
print("LIFTER_CAD_FCL_COMPLETE", flush=True)
