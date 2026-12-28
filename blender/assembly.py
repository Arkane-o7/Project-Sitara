"""Build from an empty factory scene. All output goes to the specified ignored directory."""
import sys
from pathlib import Path
import hashlib
import json
from math import radians
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from geometry import Part
from vehicle import vehicle
from pad import pad


def rig():
    p=Part("CAL","Calibration",(0,0,0),["synthetic"],True)
    p.box("chalk",(.03,0,.5),(.06,.06,1),layer="gauge")
    for i in range(5):
        p.box("carbon",(.03,0,i*.2+.05),(.064,.064,.1))
    for direction, mat in [((1,0,0),"oxide"),((0,2,0),"green"),((0,0,3),"navy")]:
        p.rod(mat,(0,0,0),direction,.015)
        p.rod(mat,Vector(direction)*.91,direction,.07,.002)
    p.box("rail",(.3,0,1.27),(.53,.04,.4))
    for x in (.14,.29,.43):
        p.box("black",(x,-.024,1.27),(.041,.02,.27),layer="01")
    for z in (1.15,1.39):
        p.box("black",(.215,-.024,z),(.17,.02,.04),layer="01")
    p.box("black",(.4,-.024,1.37),(.089,.02,.04),layer="01")
    p.socket("socket",(1,2,3))
    return p

def export(out, name, parts, manifest, register=True):
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        info=part.finish()
        if register:
            manifest["parts"].append(info)
        for obj in part.nodes:
            obj.select_set(True)
    path = out / name
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",use_selection=True,
                              export_yup=True, export_extras=True,export_animations=False,
                              export_vertex_color="ACTIVE")
    manifest["files"][name] = hashlib.sha256(path.read_bytes()).hexdigest()

def review(dest,site_parts):
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=5
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=True
    scene.render.resolution_x,scene.render.resolution_y=760,1000
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform="AgX"
    scene.world=bpy.data.worlds.new("Neutral")
    scene.world.color=(.19,.23,.29)
    bpy.ops.object.light_add(type="SUN",location=(4,-10,35))
    key=bpy.context.object
    key.data.energy=3
    key.data.angle=.12
    key.rotation_euler=(radians(42),radians(-18),radians(-40))
    bpy.ops.object.light_add(type="AREA", location=(6,-18,32))
    fill=bpy.context.object
    fill.data.energy=5200
    fill.data.shape="DISK"
    fill.data.size=22
    fill.rotation_euler=(Vector((0,0,22))-fill.location).to_track_quat("-Z","Y").to_euler()
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    dest.mkdir(parents=True,exist_ok=True)
    def render(name,eye,look,scale=None):
        cam.data.type="ORTHO" if scale else "PERSP"
        cam.data.ortho_scale=scale or 10
        cam.data.lens=35
        cam.location=eye
        cam.rotation_euler=(Vector(look)-cam.location).to_track_quat("-Z","Y").to_euler()
        scene.render.filepath=str(dest/(name+".png"))
        bpy.ops.render.render(write_still=True)
    render("perspective",(32,-52,10),(0,3,25))
    render("side",(80,6,26),(0,6,26),68)
    for obj in scene.objects:
        if obj.get("part") in site_parts:
            obj.hide_render=True
    render("front",(0,-80,26.5),(0,0,26.5),58)
    render("escape",(0,-40,42.6),(0,0,42.6),17.4)
    render("ingress",(12,40,39),(0,0,42.6),17.4)
    render("joint",(6,-7,18.87),(1,0,20))
    # Bisect each physical solid independently. Keep open cuts visible in this diagnostic.
    import bmesh
    for obj in scene.objects:
        if obj.type != "MESH" or obj.hide_render:
            continue
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],
                               plane_co=(0,.04,0),plane_no=(0,1,0),clear_inner=True)
        bm.to_mesh(obj.data)
        bm.free()
    render("section",(1,-11.5,28),(0,0,28))

def main():
    args=sys.argv[sys.argv.index("--")+1:]
    out=Path(args[0]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system="METRIC"
    info=dict(schema=1,unit="m",blender="east north up",gltf="east up south",
              tool=bpy.app.version_string,parts=[],files={})
    export(out,"rig.glb",[rig()],info)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for detail in (False,True):
        for key,factory in (("vehicle",vehicle),("pad",pad)):
            parts=factory(detail)
            export(out,key+(".glb" if detail else "-low.glb"),parts,info,detail)
            if key=="pad":
                site_parts={p.id for p in parts}
        if not detail:
            bpy.ops.object.select_all(action="SELECT")
            bpy.ops.object.delete()
    (out/"assembly.json").write_text(json.dumps(info,indent=2)+"\n")
    if len(args)>1:
        review(Path(args[1]).resolve(),site_parts)

if __name__=="__main__":
    main()
