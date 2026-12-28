"""Studio inspection of the same garment pieces used in recovery.

Blender in background mode, --python blender/suit_study.py -- OUTPUT.png [height] [samples] [frames].
Relaxed hands are for this fitting study only.
"""
from pathlib import Path
import sys
from math import cos,sin,pi
import bpy
from mathutils import Vector,Matrix

sys.path.insert(0,str(Path(__file__).parent))
from geometry import FINISH,material
import well_deck  # Shared recovery hardware finishes.
from transfer_crew import torso,legs


def optics():
    # Thin smoked lens. Use straight-through transmission so the single
    # surface does not refract rays as though the entire helmet were solid.
    graph=material("optical").node_tree
    bsdf=graph.nodes.get("Principled BSDF")
    bsdf.inputs["Coat Weight"].default_value=.52
    bsdf.inputs["Coat Roughness"].default_value=.07
    clear=graph.nodes.new("ShaderNodeBsdfTransparent")
    clear.inputs[0].default_value=(.27,.36,.46,1.)
    angle=graph.nodes.new("ShaderNodeLayerWeight")
    blend=graph.nodes.new("ShaderNodeMixShader")
    fresnel=graph.nodes.new("ShaderNodeMath")
    fresnel.operation="MULTIPLY_ADD"
    fresnel.inputs[1].default_value=.62
    fresnel.inputs[2].default_value=.38
    graph.links.new(angle.outputs["Facing"],fresnel.inputs[0])
    graph.links.new(fresnel.outputs[0],blend.inputs[0])
    graph.links.new(clear.outputs[0],blend.inputs[1])
    graph.links.new(bsdf.outputs[0],blend.inputs[2])
    graph.links.new(blend.outputs[0],graph.nodes.get("Material Output").inputs[0])


def fit():
    suit=torso(0,True,standing=True)
    lap,shin=legs(0,True)
    # Relaxed stance, slight toe-out. The same joints are folded on deck.
    for p,offset in [(suit,0.),(lap,0.),(shin,-.412)]:
        p.bake=False
        p.finish()
        if p==suit:
            continue
        for obj in p.nodes:
            if obj.type!='MESH':
                continue
            for v in obj.data.vertices:
                x,y,z=v.co
                s=1 if x>0 else -1
                local=Matrix.Rotation(s*.116,3,'Y')@Vector((x-s*.093,y+offset,z))
                v.co=local+Vector((s*(.093-.092*local.y),0,-s*.037*local.y))
            obj.data.update()


def weave():
    # Physical yarn relief at studio scale. The game uses the lofts plus
    # precomputed contact shading and has no procedural thread shader.
    for name in ('pressure','gusset','tape','welting','lace','comfort','cap','palm'):
        graph=material(name).node_tree
        link=graph.links.new
        bsdf=graph.nodes.get('Principled BSDF')
        tex=graph.nodes.new('ShaderNodeTexCoord')
        noise=graph.nodes.new('ShaderNodeTexNoise')
        link(tex.outputs['Object'],noise.inputs['Vector'])
        noise.inputs['Scale'].default_value=870
        noise.inputs['Detail'].default_value=2
        bump=graph.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.31
        bump.inputs['Distance'].default_value=.00048
        link(noise.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],bsdf.inputs['Normal'])
        bsdf.inputs['Sheen Weight'].default_value=.21


def point(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def render(dest,height=960,samples=8,frames=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=samples
    scene.cycles.max_bounces=5
    scene.cycles.use_denoising=True
    scene.render.threads_mode='FIXED'
    scene.render.threads=5
    scene.render.resolution_x,scene.render.resolution_y=height*4//5,height
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Dark studio')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(0.,0.,0.,1.)
    scene.view_settings.exposure=-1.2
    fit()
    optics()
    weave()
    FINISH['stage']=('141922',.18,.58)
    bpy.ops.mesh.primitive_plane_add(size=300,location=(0,-.885,0),rotation=(-pi/2,0,0))
    bpy.context.object.data.materials.append(material('stage'))
    def light(pos,power,w,h,color,target=(0,.2,0)):
        bpy.ops.object.light_add(type='AREA',location=pos)
        lamp=bpy.context.object
        lamp.data.shape='RECTANGLE'
        lamp.data.size=w
        lamp.data.size_y=h
        lamp.data.color=color
        lamp.data.energy=power
        point(lamp,target)
    light((-1.5,1.65,1.62),122,1.24,.33,(1,.89,.78))
    light((1.1,.48,1.62),27,.13,1.13,(.64,.78,1))
    light((.75,.91,-.84),126,.18,1.34,(.55,.74,1))
    light((-1.1,.34,-.75),75,.3,1.1,(1,.62,.32))
    light((0,1.58,-.4),40,1.2,.52,(.84,.94,1),(0,-.88,-.88))
    light((-.72,.7,1.68),9,.07,.09,(.7,.86,1))
    light((1.25,1.67,.68),10,.65,.04,(.62,.8,1),(0,.64,.1))
    light((.61,.72,1.74),6,.055,.07,(.7,.86,1))
    bpy.ops.object.camera_add()
    camera=bpy.context.object
    scene.camera=camera
    camera.data.lens=75
    aim=Vector((0,-.033,.03))
    scene.render.use_persistent_data=frames>1
    for i in range(frames):
        t=i/max(1,frames-1)
        # A continuous orbit around the actual mesh, with a gentle dolly in.
        a=.59 if frames==1 else -.77+1.54*(.5-.5*cos(t*pi))
        r=4.27+.21*sin(t*pi)
        camera.location=(sin(a)*r,.54+.15*sin(t*pi),cos(a)*r)
        back=(camera.location-aim).normalized()
        side=Vector((0,1,0)).cross(back).normalized()
        camera.rotation_euler=Matrix((side,back.cross(side),back)).transposed().to_euler()
        output=dest if frames==1 else dest.parent/f'{dest.stem}-{i:04}.png'
        scene.render.filepath=str(output.resolve())
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    render(Path(args[0]),*map(int,args[1:]))
