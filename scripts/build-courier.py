"""Blender --background --factory-startup --python scripts/build-courier.py -- /tmp/courier.glb"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

out = Path(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 0, 48


def finish(name, color, rough=0.38, metal=0.0, glow=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_backface_culling = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if glow:
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = glow
    return mat


# Synthesize three tileable maps. The same small chips expose metal, change
# roughness and recess the enamel. The micro-normal comes from height differences.
def enamel():
    mat = finish("Tangerine enamel", (1, 1, 1), 1, 1)
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    size = 256
    rng = random.Random(815)
    wear = [0.0] * (size * size)
    for _ in range(84):
        x, y = rng.randrange(size), rng.randrange(size)
        for i in range(rng.randint(1, 9)):
            wear[((y + i // 3) % size) * size + (x + i) % size] = rng.uniform(0.4, 1)
    grain = [rng.random() for _ in wear]
    height = [0.028 * g - 0.26 * w for w, g in zip(wear, grain)]
    paint, orm, normals = [], [], []
    for i, (w, g) in enumerate(zip(wear, grain)):
        x, y = i % size, i // size
        dx = height[y * size + (x - 1) % size] - height[y * size + (x + 1) % size]
        dy = height[(i - size) % len(wear)] - height[(i + size) % len(wear)]
        normal = Vector((dx, dy, 1)).normalized()
        normals.extend([*(0.5 + 0.5 * v for v in normal), 1])
        paint.extend([0.95 - 0.06 * g - 0.45 * w, 0.32 + 0.04 * g + 0.22 * w, 0.14 + 0.55 * w, 1])
        orm.extend([1, 0.29 + 0.16 * g + 0.24 * w, 0.09 + 0.88 * w, 1])

    def texture(label, values, space):
        img = bpy.data.images.new(label, width=size, height=size, alpha=False)
        img.colorspace_settings.name = space
        img.pixels.foreach_set(values)
        img.pack()
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = img
        return node.outputs["Color"]

    tree.links.new(texture("Paint", paint, "sRGB"), shader.inputs["Base Color"])
    split = tree.nodes.new("ShaderNodeSeparateColor")
    tree.links.new(texture("ORM", orm, "Non-Color"), split.inputs[0])
    tree.links.new(split.outputs["Green"], shader.inputs["Roughness"])
    tree.links.new(split.outputs["Blue"], shader.inputs["Metallic"])
    bump = tree.nodes.new("ShaderNodeNormalMap")
    tree.links.new(texture("Dents", normals, "Non-Color"), bump.inputs["Color"])
    tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


shell = enamel()
ivory = finish("Porcelain", (0.96, 0.82, 0.61))
rubber = finish("Gaskets", (0.023, 0.033, 0.066), 0.62)
glass = finish("Visor", (0.009, 0.028, 0.055), 0.19, 0.28)
mint = finish("Signal", (0.11, 0.97, 0.78), glow=1.1)
steel = finish("Titanium", (0.28, 0.38, 0.49), 0.34, 0.72)
parts = []


def part(bone, mat, pos, size, bevel=0, tilt=0):
    if bevel:
        bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.5, location=pos)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        edge = o.modifiers.new("Rounded casting", "BEVEL")
        edge.width, edge.segments = bevel, 5
        bpy.ops.object.modifier_apply(modifier=edge.name)
    for p in o.data.polygons:
        p.use_smooth = True
    if bevel:
        weights = o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        bpy.ops.object.modifier_apply(modifier=weights.name)
    o.rotation_euler.y = math.radians(tilt)
    o.data.materials.append(mat)
    o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))), 1, "REPLACE")
    parts.append(o)


# +Z up, -Y facing, converted to +Y up, +Z facing by the glTF exporter.
for s in [-1, 1]:
    x = s * 0.225
    part("Base", rubber, (x, -0.04, 0.065), (0.405, 0.55, 0.13), 0.06)
    part("Base", ivory, (x, -0.04, 0.17), (0.405, 0.55, 0.235), 0.10)
    part("Base", steel, (x, 0, 0.35), (0.2, 0.24, 0.26), 0.046)
part("Base", rubber, (0, 0, 0.45), (0.66, 0.45, 0.21), 0.1)
part("Base", shell, (0, 0, 0.68), (0.84, 0.58, 0.55), 0.16)
part("Base", rubber, (0, 0, 1.0), (0.48, 0.44, 0.22), 0.065)
part("Base", ivory, (0, -0.293, 0.68), (0.46, 0.056, 0.31), 0.026)
for i in range(3):
    part("Base", glass if i == 2 else mint, (i * 0.115 - 0.115, -0.326, 0.68), (0.08, 0.028, 0.18), 0.012)
part("Head", shell, (0, 0, 1.42), (1.31, 0.89, 0.83), 0.27)
part("Head", ivory, (0, -0.329, 1.42), (1.215, 0.37, 0.725), 0.18)
part("Head", glass, (0, -0.418, 1.42), (1.108, 0.27, 0.60), 0.134)
for s in [-1, 1]:
    part("Head", mint, (s * 0.236, -0.552, 1.465), (0.096, 0.033, 0.19), 0.016)
    part("Head", shell, (s * 0.35, -0.552, 1.346), (0.11, 0.02, 0.037), 0.009)
    part("Head", rubber, (s * 0.64, 0, 1.434), (0.143, 0.44, 0.43), 0.068)
    part("Head", ivory, (s * 0.723, 0, 1.434), (0.13, 0.35, 0.35), 0.062)
    part("Head", shell, (s * 0.786, 0, 1.434), (0.066, 0.21, 0.21), 0.032)
    part("Head", mint, (s * 0.049, -0.556, 1.339), (0.119, 0.02, 0.032), 0.009, -s * 26)
part("Head", rubber, (-0.32, 0, 1.828), (0.18, 0.17, 0.12), 0.047)
part("Aerial", steel, (-0.32, 0, 2.0), (0.043, 0.043, 0.32), 0.018)
part("Aerial", mint, (-0.32, 0, 2.16), (0.164, 0.164, 0.164))
for s in [-1, 1]:
    part("Base", steel, (s * 0.47, 0, 0.798), (0.235, 0.265, 0.255))
part("Base", ivory, (-0.588, 0, 0.616), (0.265, 0.327, 0.45), 0.118, 23)
part("Base", rubber, (-0.69, 0, 0.373), (0.251, 0.29, 0.223))
part("Base", ivory, (-0.739, 0, 0.243), (0.275, 0.21, 0.237), 0.085, 19)
part("Base", ivory, (-0.599, 0, 0.241), (0.13, 0.15, 0.14))
part("Base", ivory, (0.688, 0, 0.804), (0.403, 0.30, 0.255), 0.11)
part("Wave", rubber, (0.90, 0, 0.81), (0.256, 0.25, 0.256))
part("Wave", shell, (1.076, 0, 0.81), (0.305, 0.28, 0.265), 0.086)
part("Wave", rubber, (1.206, 0, 0.81), (0.096, 0.241, 0.234), 0.033)
part("Wave", ivory, (1.357, 0, 0.81), (0.314, 0.193, 0.324), 0.084)
part("Wave", ivory, (1.312, 0, 1.00), (0.17, 0.16, 0.156))

bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
mesh = bpy.context.object
mesh.name = "Courier"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

arm = bpy.data.armatures.new("Courier rig")
rig = bpy.data.objects.new("Courier rig", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, x, z, parent in [
    ("Base", 0, 0, None), ("Head", 0, 1, "Base"),
    ("Aerial", -0.32, 1.84, "Head"), ("Wave", 0.9, 0.81, "Base"),
]:
    bone = arm.edit_bones.new(name)
    bone.head, bone.tail = (x, 0, z), (x, 0, z + 0.28)
    if parent:
        bone.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode="POSE")
for name, angles in {
    "Wave": [-35, 25, 80, 43, 81, 44, 80, 26, -35],
    "Head": [-6, -3, 6, 9, 6, 9, 5, -3, -6],
    "Aerial": [14, 10, -3, 15, -6, 15, -3, 10, 14],
}.items():
    joint = rig.pose.bones[name]
    joint.rotation_mode = "XYZ"
    for i, angle in enumerate(angles):
        joint.rotation_euler.z = math.radians(angle)
        joint.keyframe_insert("rotation_euler", frame=6 * i)
bpy.ops.object.mode_set(mode="OBJECT")
rig.animation_data.action.name = "Hello"
mesh.parent = rig
mesh.modifiers.new("Skin", "ARMATURE").object = rig
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True,
                          export_animations=True, export_skins=True)
