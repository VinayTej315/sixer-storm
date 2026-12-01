"""
Sixer Storm - Blender Batsman 3D Setup Script
Run this script inside Blender's Scripting workspace (Alt+P) to automatically:
1. Spawn aligned Front, Right, Back, and Top Orthographic Reference Image Empties
   scaled exactly to 1.250 m character height with feet grounded at Z = 0.000 m.
2. Create Principled BSDF materials wired directly to the supplied texture maps.
"""

import bpy
import os
import math

# Auto-detect pack directory (or fallback to project path)
PACK_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else ""
if not os.path.exists(os.path.join(PACK_DIR, "ortho_views")):
    PACK_DIR = r"C:\GAME_DEV\2D cricket game\art\blender_batsman_pack"

ORTHO_DIR = os.path.join(PACK_DIR, "ortho_views")
BAT_DIR = os.path.join(PACK_DIR, "prop_bat_pack")
TEX_DIR = os.path.join(PACK_DIR, "textures")

# 1.25m character scale: 850px in 1024px -> plane size = 1.50588m, Z center = 0.625m
PLANE_SIZE = 1.50588
Z_CENTER = 0.625

# 0.580m bat prop scale: 850px in 1024px -> plane size = 0.69873m, Z center = 0.290m
BAT_PLANE_SIZE = 0.69873
BAT_Z_CENTER = 0.290

def get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col

def spawn_ref_image(name, filepath, location, rotation_deg, col, size=PLANE_SIZE, alpha=0.65):
    if not os.path.exists(filepath):
        print(f"[WARN] Missing reference image: {filepath}")
        return None
    if name in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)

    img = bpy.data.images.load(filepath, check_existing=True)
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'IMAGE'
    empty.data = img
    empty.empty_display_size = size
    empty.location = location
    empty.rotation_euler = tuple(math.radians(a) for a in rotation_deg)
    empty.use_empty_image_alpha = True
    empty.color = (1.0, 1.0, 1.0, alpha)
    if hasattr(empty, "empty_image_depth"):
        empty.empty_image_depth = 'BACK'
    empty.hide_select = True
    col.objects.link(empty)
    return empty

def create_pbr_material(name, base_color=None, albedo_file=None, roughness=0.45,
                        roughness_file=None, bump_file=None, metallic=0.0, bump_strength=0.15):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if base_color is not None:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)

    if albedo_file:
        path = os.path.join(TEX_DIR, albedo_file)
        if os.path.exists(path):
            tex = nodes.new("ShaderNodeTexImage")
            tex.location = (-300, 200)
            tex.image = bpy.data.images.load(path, check_existing=True)
            links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if roughness_file:
        path = os.path.join(TEX_DIR, roughness_file)
        if os.path.exists(path):
            rtex = nodes.new("ShaderNodeTexImage")
            rtex.location = (-300, -50)
            rtex.image = bpy.data.images.load(path, check_existing=True)
            rtex.image.colorspace_settings.name = 'Non-Color'
            links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])

    if bump_file:
        path = os.path.join(TEX_DIR, bump_file)
        if os.path.exists(path):
            btex = nodes.new("ShaderNodeTexImage")
            btex.location = (-450, -300)
            btex.image = bpy.data.images.load(path, check_existing=True)
            btex.image.colorspace_settings.name = 'Non-Color'

            bump = nodes.new("ShaderNodeBump")
            bump.location = (-150, -300)
            bump.inputs["Strength"].default_value = bump_strength
            links.new(btex.outputs["Color"], bump.inputs["Height"])
            links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat

def main():
    ref_col = get_or_create_collection("Reference_Views")

    # Clean bat-free Character Views (Front, Right, Left, Top, Back)
    spawn_ref_image("Ref_Front_Numpad1",     os.path.join(ORTHO_DIR, "batsman_ortho_front.png"), (0.0, 0.45, Z_CENTER),  (90, 0, 0),   ref_col)
    spawn_ref_image("Ref_Right_Numpad3",     os.path.join(ORTHO_DIR, "batsman_ortho_right.png"), (-0.45, 0.0, Z_CENTER), (90, 0, 90),  ref_col)
    spawn_ref_image("Ref_Left_CtrlNumpad3",  os.path.join(ORTHO_DIR, "batsman_ortho_left.png"),  (0.45, 0.0, Z_CENTER),  (90, 0, -90), ref_col)
    spawn_ref_image("Ref_Top_Numpad7",       os.path.join(ORTHO_DIR, "batsman_ortho_top.png"),   (0.0, 0.0, 1.35),       (0, 0, 0),    ref_col)
    back = spawn_ref_image("Ref_Back_CtrlNumpad1", os.path.join(ORTHO_DIR, "batsman_ortho_back.png"), (0.0, -0.45, Z_CENTER), (90, 0, 180), ref_col)
    if back:
        back.hide_viewport = True

    # Separate Cricket Bat Prop Views (0.580m standalone prop, hidden by default - toggle eye icon in Outliner when modeling bat!)
    bat_col = get_or_create_collection("Prop_Bat_Refs")
    for obj_name, fn, loc, rot in [
        ("Bat_Front_Numpad1", "bat_ortho_front.png", (0.0, 0.25, BAT_Z_CENTER),  (90, 0, 0)),
        ("Bat_Right_Numpad3", "bat_ortho_right.png", (-0.25, 0.0, BAT_Z_CENTER), (90, 0, 90)),
        ("Bat_Top_Numpad7",   "bat_ortho_top.png",   (0.0, 0.0, 0.65),           (0, 0, 0)),
    ]:
        b_obj = spawn_ref_image(obj_name, os.path.join(BAT_DIR, fn), loc, rot, bat_col, size=BAT_PLANE_SIZE)
        if b_obj:
            b_obj.hide_viewport = True

    # Create stylized vinyl-toy & cricket gear materials
    create_pbr_material("MAT_Kit_Atlas", albedo_file="tex_batsman_kit_albedo.png", roughness=0.50)
    create_pbr_material("MAT_Jersey_Back7", albedo_file="tex_jersey_back_7_albedo.png",
                        roughness_file="tex_jersey_fabric_roughness.png", bump_file="tex_jersey_fabric_bump.png", bump_strength=0.10)
    create_pbr_material("MAT_Jersey_Blue", base_color=(0.029, 0.147, 1.0),
                        roughness_file="tex_jersey_fabric_roughness.png", bump_file="tex_jersey_fabric_bump.png", bump_strength=0.10)
    create_pbr_material("MAT_Trim_Yellow", base_color=(1.0, 0.644, 0.049), roughness=0.45)
    create_pbr_material("MAT_Helmet_NavyStripe", albedo_file="tex_helmet_navy_stripe_albedo.png", roughness=0.26)
    create_pbr_material("MAT_Steel_Grille", base_color=(0.115, 0.138, 0.181), roughness=0.28, metallic=0.88)
    create_pbr_material("MAT_Pads_Quilted", albedo_file="tex_pads_quilted_albedo.png",
                        bump_file="tex_pads_quilted_bump.png", roughness=0.40, bump_strength=0.20)
    create_pbr_material("MAT_Willow_Bat", albedo_file="tex_bat_willow_albedo.png",
                        roughness_file="tex_bat_willow_roughness.png")
    create_pbr_material("MAT_Eye_Chibi_Brown", albedo_file="tex_eye_chibi_brown_albedo.png", roughness=0.08)
    create_pbr_material("MAT_Skin_Chibi", base_color=(0.799, 0.423, 0.258), roughness=0.48)
    create_pbr_material("MAT_Hair_Dark", base_color=(0.012, 0.007, 0.005), roughness=0.58)

    print("Sixer Storm Batsman reference views & materials successfully set up in Blender!")

if __name__ == "__main__":
    main()
