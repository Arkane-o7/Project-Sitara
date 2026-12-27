"""Studio inspection of the same garment pieces used in recovery.

Blender in background mode, --python blender/suit_study.py -- OUTPUT.png [height] [samples] [frames].
A separate closed shield and relaxed hands are for this fitting study only.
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
from marine import cable


def shield(p):
    FINISH['optical']=('081123',.62,.115)
    p.layer='optics'
    rows=[]
    n=56
    for j in range(39):
        t=j/38
        y=.523+t*.241
        # Rim follows the upper hood. Tuck the bottom into the seal.
        radius=.132*(1-.77*abs(t-.435)**2.45)*min(1.,(1.025-t)**.41*2.09)
        depth=.168*(1-.89*abs(t-.46)**2.15)*min(1.,(1.015-t)**.42*2.2)
        rows.append([(radius*sin(a),y,.019+depth*cos(a))
                     for a in [(k/n-.5)*pi for k in range(n+1)]])
    p.geo('optical',[v for row in rows for v in row],
          [(k,k+1,k+n+2,k+n+1) for j in range(38) for k in range(j*(n+1),j*(n+1)+n)])
    # Crown cover and the rubber gasket around the visor.
    from marine import ellipse
    ellipse(p,'pressure',(0,.738,-.004),(.12,.065,.124))
    for k in (0,-1):
        cable(p,'pressure',[(v[k][0]*1.04,v[k][1],v[k][2]-.016) for v in rows],.013)
    for row in (rows[0],rows[-1]):
        cable(p,'nickel',row,.004)
    for k in (0,-1):
        cable(p,'tape',[row[k] for row in rows],.006)
    bsdf=material('optical').node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Coat Weight'].default_value=.66
    bsdf.inputs['Coat Roughness'].default_value=.048


def fit():
    suit=torso(0,True,standing=True)
    shield(suit)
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
    light((-1.5,1.65,1.62),122,.77,1.12,(1,.89,.78))
    light((1.1,.48,1.62),27,.23,.86,(.64,.78,1))
    light((.75,.91,-.84),126,.32,1.34,(.55,.74,1))
    light((-1.1,.34,-.75),75,.3,1.1,(1,.62,.32))
    light((0,1.58,-.4),40,1.2,.52,(.84,.94,1),(0,-.88,-.88))
    light((-.72,.7,1.68),9,.07,.09,(.7,.86,1))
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
