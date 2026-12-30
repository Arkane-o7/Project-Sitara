"""Run only inside the Unreal PythonScriptPlugin through desktop.py --materials."""
from pathlib import Path
import hashlib
import os
import unreal as u

ROOT=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).parent
DATA=ROOT/'build/ue-maps'
OUT='/Game/SitaraGenerated'
edit=u.MaterialEditingLibrary
assets=u.EditorAssetLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
prop=u.MaterialProperty
if not assets.does_directory_exist(OUT):
    assets.make_directory(OUT)


def settings(obj,**values):
    for key,value in values.items():
        obj.set_editor_property(key,value)
    return obj


def save(asset):
    if not assets.save_loaded_asset(asset,False):
        raise RuntimeError('Failed to save '+asset.get_name())


def image(name,mask=False):
    uri=OUT+'/'+name
    file=DATA/(name+'.png')
    stamp=DATA/(name+'.sha')
    fingerprint=hashlib.sha256(file.read_bytes()).hexdigest()
    if not assets.does_asset_exist(uri) or not stamp.exists() or stamp.read_text()!=fingerprint:
        task=settings(u.AssetImportTask(),automated=True,replace_existing=True,save=False,
                      filename=str(file),destination_path=OUT)
        tools.import_asset_tasks([task])
    tex=assets.load_asset(uri)
    if not tex:
        raise RuntimeError('Failed to import '+file.name)
    # The packed city, cloud and noise channels have unrelated values. Block
    # compression created square light patches and lost cities at dawn.
    codec=u.TextureCompressionSettings.TC_MASKS if mask else u.TextureCompressionSettings.TC_DEFAULT
    if name in ('T_Weather','T_Ripples'):
        codec=u.TextureCompressionSettings.TC_VECTOR_DISPLACEMENTMAP
    settings(tex,srgb=not mask,address_y=u.TextureAddress.TA_CLAMP,compression_settings=codec)
    if name=='T_Ripples':
        settings(tex,address_y=u.TextureAddress.TA_WRAP,address_x=u.TextureAddress.TA_WRAP)
    # The two global maps are already held resident by the sky. Include
    # their top mip at first draw so cities appear with the title, even
    # when launching the cooked game without a populated streaming cache.
    if name in ('T_Day','T_Weather'):
        settings(tex,never_stream=True)
    save(tex)
    stamp.write_text(fingerprint)
    return tex


def graph(name,unlit=False):
    uri=OUT+'/'+name
    if assets.does_asset_exist(uri):
        m=assets.load_asset(uri)
        edit.delete_all_material_expressions(m)
    else:
        m=tools.create_asset(name,OUT,u.Material,u.MaterialFactoryNew())
    settings(m,two_sided=unlit,shading_model=u.MaterialShadingModel.MSM_UNLIT if unlit
             else u.MaterialShadingModel.MSM_DEFAULT_LIT)
    return m


def node(m,kind,x,y,**args):
    return settings(edit.create_material_expression(m,kind,x,y),**args)


def output(n,p):
    if not edit.connect_material_property(n,'',p):
        raise ValueError('Material output '+str(p))


def finish(m):
    edit.recompile_material(m)
    save(m)
    u.log('SITARA generated '+m.get_path_name())


def bounce_field():
    name='MPC_Rail'
    uri=OUT+'/'+name
    fields=('UpperDiffuse','LowerDiffuse')
    if assets.does_asset_exist(uri):
        result=assets.load_asset(uri)
    else:
        result=tools.create_asset(name,OUT,u.MaterialParameterCollection,
                                  u.MaterialParameterCollectionFactoryNew())
    existing=result.get_editor_property('vector_parameters')
    if [str(p.get_editor_property('parameter_name')) for p in existing]!=list(fields):
        settings(result,vector_parameters=[
            settings(u.CollectionVectorParameter(),parameter_name=f,default_value=u.LinearColor(0.,0.,0.,0.))
            for f in fields])
        save(result)
    return result


def paint():
    field=bounce_field()
    m=graph('M_Hardware')
    colour=node(m,u.MaterialExpressionVectorParameter,-960,-430,parameter_name='Color',
                default_value=u.LinearColor(.7,.7,.7,1))
    output(colour,prop.MP_BASE_COLOR)
    metal=node(m,u.MaterialExpressionScalarParameter,-960,-210,parameter_name='Metallic',default_value=0.)
    output(metal,prop.MP_METALLIC)
    output(node(m,u.MaterialExpressionScalarParameter,-330,500,parameter_name='Roughness',
                default_value=.55),prop.MP_ROUGHNESS)
    # UE's additional radiance port sums diffuse interreflection with the
    # separate self-lit component. Direct sources remain in the lit pass.
    inputs=[('Coating',colour),('Metal',metal),
            ('Lamp',node(m,u.MaterialExpressionVectorParameter,-960,-80,parameter_name='LampRadiance',
                         default_value=u.LinearColor(0.,0.,0.,1.))),
            ('Facing',node(m,u.MaterialExpressionPixelNormalWS,-960,120))]
    for i,key in enumerate(('UpperDiffuse','LowerDiffuse')):
        inputs.append((key,node(m,u.MaterialExpressionCollectionParameter,-960,230+150*i,
                                collection=field,parameter_name=key)))
    code="""float upper=saturate(0.5+0.5*Facing.z);
float3 indirect=lerp(LowerDiffuse.rgb,UpperDiffuse.rgb,upper);
return Lamp.rgb+indirect*Coating.rgb*((1.0-saturate(Metal))/3.14159265);"""
    shade=node(m,u.MaterialExpressionCustom,-410,60,description='Diffuse yard interreflection and lamps',
               code=code,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
               inputs=[settings(u.CustomInput(),input_name=k) for k,_ in inputs])
    for key,source in inputs:
        if not edit.connect_material_expressions(source,'',shade,key):
            raise ValueError('Missing yard material input '+key)
    output(shade,prop.MP_EMISSIVE_COLOR)
    finish(m)


def outline():
    # Surface normals provide a soft rim with minimal opacity over the tanks.
    m=graph('M_Outline',True)
    settings(m,blend_mode=u.BlendMode.BLEND_TRANSLUCENT,two_sided=False)
    output(node(m,u.MaterialExpressionVectorParameter,-330,-300,parameter_name='Glow',
                default_value=u.LinearColor(.37,.65,.85,1.)),prop.MP_EMISSIVE_COLOR)
    rim=node(m,u.MaterialExpressionFresnel,-760,0)
    opacity=node(m,u.MaterialExpressionCustom,-370,0,code='return .052+.32*Rim;',
                 description='Shell depth cue',output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
                 inputs=[settings(u.CustomInput(),input_name='Rim')])
    if not edit.connect_material_expressions(rim,'',opacity,'Rim'):
        raise ValueError('Missing shell rim')
    output(opacity,prop.MP_OPACITY)
    finish(m)


def studio():
    m=graph('M_Studio',True)
    colour=node(m,u.MaterialExpressionCustom,-350,0,
        code="""float2 uv=Parameters.SvPosition.xy*View.ViewSizeAndInvSize.zw;
                float2 p=(uv-float2(.5,.4))*float2(1.65,1.1);
                float falloff=exp(-3.6*dot(p,p));
                return lerp(float3(.002,.004,.008),float3(.021,.043,.071),falloff);""",
        description='Inspection backdrop',output_type=u.CustomMaterialOutputType.CMOT_FLOAT3)
    output(colour,prop.MP_EMISSIVE_COLOR)
    finish(m)


def mission_room():
    # The interior uses its own diffuse field in local north/east/up axes.
    # UV pairs carry linear reflectance, the area mask and the finish index.
    m=graph('M_Gallery',True)
    settings(m,used_with_instanced_static_meshes=True,two_sided=False)
    inputs=[('RG',node(m,u.MaterialExpressionTextureCoordinate,-890,-300,coordinate_index=0)),
            ('BK',node(m,u.MaterialExpressionTextureCoordinate,-890,-90,coordinate_index=1)),
            ('Facing',node(m,u.MaterialExpressionPixelNormalWS,-890,120)),
            ('EyeRay',node(m,u.MaterialExpressionCameraVectorWS,-890,330))]
    code="""float3 base=float3(RG.xy,BK.x);
if (BK.y>1.5) return base*1.9;
float alloy=step(0.5,BK.y);
float3 main=normalize(float3(4.,-2.,10.));
float3 rear=normalize(float3(-4.,-.18,3.));
float3 n=normalize(Facing);
float3 key=float3(1.,.905,.817)*1.28*saturate(dot(main,n));
float3 back=float3(.716,.791,1.)*.64*saturate(dot(rear,n));
float3 bounce=lerp(float3(.73,.71,.71),float3(1.,.974,.92),.5+.5*n.z)*1.61;
float3 rim=lerp(float3(.035,.035,.035),base,.53*alloy);
float gloss=lerp(9.,33.,alloy);
float peak=pow(saturate(dot(n,normalize(EyeRay+main))),gloss);
// Match the photographic floor and ceiling in the fixed filmic pipeline.
return .435*((key+back+bounce)*base*(1.-.53*alloy)/3.14159265
    + rim*key*peak*(.18+.35*alloy));"""
    shade=node(m,u.MaterialExpressionCustom,-405,50,description='Diffuse ceiling, glints and luminaires',
               code=code,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
               inputs=[settings(u.CustomInput(),input_name=k) for k,_ in inputs])
    for key,source in inputs:
        if not edit.connect_material_expressions(source,'',shade,key):
            raise ValueError('Missing room material input '+key)
    output(shade,prop.MP_EMISSIVE_COLOR)
    finish(m)


def panel(default):
    m=graph('M_Readout',True)
    face=node(m,u.MaterialExpressionTextureSampleParameter2D,-340,40,
              texture=default,parameter_name='FlightCanvas')
    output(face,prop.MP_EMISSIVE_COLOR)
    finish(m)


def fog_cards(atlas):
    m=graph('M_Plume',True)
    settings(m,blend_mode=u.BlendMode.BLEND_TRANSLUCENT)
    sample=node(m,u.MaterialExpressionTextureSample,-1140,-120,texture=atlas,
                sampler_type=u.MaterialSamplerType.SAMPLERTYPE_MASKS)
    tint=node(m,u.MaterialExpressionVertexColor,-1140,-400)
    weight=node(m,u.MaterialExpressionTextureCoordinate,-1140,200,coordinate_index=1)
    # UV1 packs the positive HDR scale and optical weight. Tile data is linear.
    for output_type,port,code,inputs,offset in [
        (u.CustomMaterialOutputType.CMOT_FLOAT3,prop.MP_EMISSIVE_COLOR,
         'return Ink * DepthTint.x * (.30 + .98 * Cloud.g);',
         [('Ink',tint),('Cloud',sample),('DepthTint',weight)],-270),
        (u.CustomMaterialOutputType.CMOT_FLOAT1,prop.MP_OPACITY,
         'return saturate(Cloud.r * DepthTint.y);',
         [('Cloud',sample),('DepthTint',weight)],145)]:
        expr=node(m,u.MaterialExpressionCustom,-620,offset,code=code,output_type=output_type,
                  inputs=[settings(u.CustomInput(),input_name=k) for k,_ in inputs])
        for name,link in inputs:
            if not edit.connect_material_expressions(link,'',expr,name):
                raise ValueError('Missing plume channel '+name)
        output(expr,port)
    finish(m)


def lift():
    # Match the same moving optical frame as web/src/lift.ts. Per-mesh
    # coordinates stay stable at any origin offset or height.
    m=graph('M_LiftSteel',True)
    settings(m,two_sided=False)
    entries=[
        ('Plan',node(m,u.MaterialExpressionTextureCoordinate,-1100,-440,coordinate_index=0)),
        ('Face',node(m,u.MaterialExpressionTextureCoordinate,-1100,-250,coordinate_index=1)),
        ('LocalEye',node(m,u.MaterialExpressionVectorParameter,-1100,-50,parameter_name='LocalEye',
                         default_value=u.LinearColor(0.,-2.,1.64,1.))),
        ('Landing',node(m,u.MaterialExpressionScalarParameter,-1100,280,parameter_name='Landing',
                        default_value=1.))]
    shade=node(m,u.MaterialExpressionCustom,-490,-190,description='Car walls and floor',
               code=(ROOT/'desktop/Shaders/Lift.ush').read_text(),
               output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
               inputs=[settings(u.CustomInput(),input_name=k) for k,_ in entries])
    for k,n in entries:
        if not edit.connect_material_expressions(n,'',shade,k):
            raise ValueError('Missing lift material input '+k)
    output(shade,prop.MP_EMISSIVE_COLOR)
    finish(m)
    m=graph('M_LiftGlass',True)
    settings(m,blend_mode=u.BlendMode.BLEND_TRANSLUCENT,two_sided=False)
    output(node(m,u.MaterialExpressionVectorParameter,-610,-180,parameter_name='Tint',
                default_value=u.LinearColor(.21,.31,.38,1.)),prop.MP_EMISSIVE_COLOR)
    output(node(m,u.MaterialExpressionScalarParameter,-610,120,parameter_name='TransmissionLoss',
                default_value=.125),prop.MP_OPACITY)
    finish(m)


def visor():
    m=graph('M_Visor',True)
    settings(m,blend_mode=u.BlendMode.BLEND_TRANSLUCENT,two_sided=False)
    inputs=[('Eye',node(m,u.MaterialExpressionCameraVectorWS,-980,-650)),
            ('LensNormal',node(m,u.MaterialExpressionPixelNormalWS,-980,-430))]
    for i,key in enumerate(('Starboard','Bow','Roof','Centre','WorkLight')):
        inputs.append((key,node(m,u.MaterialExpressionVectorParameter,-980,-210+i*250,
                                parameter_name=key,default_value=u.LinearColor(0.,0.,1.,1.))))
    for port,kind,entries,code,y in [
            (prop.MP_EMISSIVE_COLOR,u.CustomMaterialOutputType.CMOT_FLOAT3,inputs,
             (ROOT/'desktop/Shaders/Visor.ush').read_text(),-350),
            (prop.MP_OPACITY,u.CustomMaterialOutputType.CMOT_FLOAT1,inputs[:2],
             'return .77+.23*pow(1-saturate(dot(normalize(Eye),normalize(LensNormal))),2.6);',160)]:
        shader=node(m,u.MaterialExpressionCustom,-430,y,description='Recovery visor',
                    code=code,output_type=kind,inputs=[settings(u.CustomInput(),input_name=k) for k,_ in entries])
        for key,source in entries:
            if not edit.connect_material_expressions(source,'',shader,key):
                raise ValueError('Missing visor input '+key)
        output(shader,port)
    finish(m)


def entry_light(field):
    m=graph('M_EntryLight',True)
    settings(m,blend_mode=u.BlendMode.BLEND_ADDITIVE)
    # Same angular falloff and fine structure as web/src/entry-light.ts.
    # UV0 moves with the gas. Two further UV pairs carry radiance,
    # incidence and contrast without clipping the hot centre to 8 bits.
    entries=[
        ('Ink',node(m,u.MaterialExpressionVertexColor,-1120,-440)),
        ('Field',node(m,u.MaterialExpressionTextureSample,-1120,-160,texture=field,
                      sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)),
        ('Weight',node(m,u.MaterialExpressionTextureCoordinate,-1120,220,coordinate_index=1)),
        ('Contrast',node(m,u.MaterialExpressionTextureCoordinate,-1120,410,coordinate_index=2)),
    ]
    shader=node(m,u.MaterialExpressionCustom,-490,-120,code="""
        float edge = smoothstep(.018,.27,abs(Weight.y));
        float grain = dot(Field.rgb-.5,float3(1.21,.82,.84));
        return Ink * Weight.x * edge * max(0., 1.+Contrast.x*grain);
        """,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        inputs=[settings(u.CustomInput(),input_name=k) for k,_ in entries])
    for key,value in entries:
        if not edit.connect_material_expressions(value,'',shader,key):
            raise ValueError('Missing entry light channel '+key)
    output(shader,prop.MP_EMISSIVE_COLOR)
    output(node(m,u.MaterialExpressionConstant,-300,170,r=1.),prop.MP_OPACITY)
    finish(m)


def descent():
    m=graph('M_Fabric')
    settings(m,two_sided=True)
    output(node(m,u.MaterialExpressionVertexColor,-360,-190),prop.MP_BASE_COLOR)
    output(node(m,u.MaterialExpressionConstant,-360,70,r=.88),prop.MP_ROUGHNESS)
    finish(m)

    m=graph('M_Rigging',True)
    settings(m,blend_mode=u.BlendMode.BLEND_TRANSLUCENT)
    vertex=node(m,u.MaterialExpressionVertexColor,-450,-200)
    output(vertex,prop.MP_EMISSIVE_COLOR)
    if not edit.connect_material_property(vertex,'A',prop.MP_OPACITY):
        raise ValueError('Missing rigging opacity')
    finish(m)


def ocean(ripples):
    m=graph('M_Ocean',True)
    settings(m,blend_mode=u.BlendMode.BLEND_MASKED,opacity_mask_clip_value=.5)
    entries=[(name,node(m,u.MaterialExpressionTextureCoordinate,-1130,-1090+i*200,coordinate_index=i))
             for i,name in enumerate(('PatchCoord','Heave','WaveGradient'))]
    for i,name in enumerate(('WaterEye','Daystar','FirstPhase','LastPhase','Breaker','HullAt','Craft','BoatAxis','WellSill','WellSize')):
        entries.append((name,node(m,u.MaterialExpressionVectorParameter,-1130,-340+i*260,
                        parameter_name=name,default_value=u.LinearColor(0.,0.,1.,1.))))
    entries.append(('SlopeField',node(m,u.MaterialExpressionTextureObjectParameter,-1150,1840,
                    parameter_name='SlopeField',texture=ripples,
                    sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)))
    shader=node(m,u.MaterialExpressionCustom,-460,0,code=(ROOT/'desktop/Shaders/Ocean.ush').read_text(),
                description='SITARA recovery water',output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
                inputs=[settings(u.CustomInput(),input_name=k) for k,_ in entries])
    for key,source in entries:
        if not edit.connect_material_expressions(source,'',shader,key):
            raise ValueError('Failed to bind ocean argument '+key)
    output(shader,prop.MP_EMISSIVE_COLOR)
    fade=node(m,u.MaterialExpressionCustom,-430,680,code="""
        float r=length(Lens-float3(Plan,Z.x));
        float altitude=Lens.z-Z.x-dot(Plan,Plan)/12756273.;
        float w=smoothstep(150.,800.,altitude);
        float vanish=smoothstep(1100.,2610.,altitude);
        float blend=lerp(1.,(1.-vanish)*(1.-smoothstep(1400.,8300.,r)),w);
        float grain=frac(52.982*frac(dot(floor(Parameters.SvPosition.xy),float2(.06711056,.00583715))));
        float2 dock=Sill.xy-Plan;
        float dry=step(0.,Sill.z)*step(Sill.z,0.)*step(abs(dock.x),Size.x+.14)*
            step(-.06,dock.y)*step(dock.y,Size.y+.23);
        return step(grain+.00001+dry,blend);
        """,output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
        inputs=[settings(u.CustomInput(),input_name=k) for k in ['Plan','Z','Lens','Sill','Size']])
    for (name,index) in [('Plan',0),('Z',1),('Lens',3),('Sill',11),('Size',12)]:
        if not edit.connect_material_expressions(entries[index][1],'',fade,name):
            raise ValueError('Failed to bind water transition '+name)
    output(fade,prop.MP_OPACITY_MASK)
    finish(m)


def grove(atlas):
    m=graph('M_Grove')
    settings(m,blend_mode=u.BlendMode.BLEND_MASKED,two_sided=True,opacity_mask_clip_value=.5)
    sample=node(m,u.MaterialExpressionTextureSample,-1110,-360,texture=atlas,
                sampler_type=u.MaterialSamplerType.SAMPLERTYPE_MASKS)
    tint=node(m,u.MaterialExpressionVertexColor,-1110,-640)
    depth=node(m,u.MaterialExpressionPixelDepth,-1110,120)
    # Back faces of thin projections represent the same crown. Counter
    # the automatic reversal of their normals on a two-sided material.
    sign=node(m,u.MaterialExpressionTwoSidedSign,-1110,420)
    look=node(m,u.MaterialExpressionCameraVectorWS,-1110,650)
    uv=node(m,u.MaterialExpressionTextureCoordinate,-1110,850)
    for kind,port,code,inputs,y in [
        (u.CustomMaterialOutputType.CMOT_FLOAT3,prop.MP_NORMAL,
         'return float3(0.,0.,Facing);',[('Facing',sign)],360),
        (u.CustomMaterialOutputType.CMOT_FLOAT3,prop.MP_BASE_COLOR,
         """return lerp(Ink,float3(.096,.068,.041),Crown.b) * (.37+1.04*Crown.g);""",
         [('Ink',tint),('Crown',sample)],-350),
        (u.CustomMaterialOutputType.CMOT_FLOAT1,prop.MP_OPACITY_MASK,
         """float hash=frac(52.982*frac(dot(floor(Parameters.SvPosition.xy),float2(.06711056,.00583715))));
            float top=Tex.y<.5?1.:smoothstep(.14,.47,abs(ViewRay.z));
            return step(.34,Crown.r)*step(hash+.00001,top*(1.-smoothstep(96000.,216000.,Depth)));""",
         [('Crown',sample),('Depth',depth),('ViewRay',look),('Tex',uv)],85)]:
        expr=node(m,u.MaterialExpressionCustom,-570,y,code=code,output_type=kind,
                  inputs=[settings(u.CustomInput(),input_name=k) for k,_ in inputs])
        for name,link in inputs:
            if not edit.connect_material_expressions(link,'',expr,name):
                raise ValueError('Missing canopy input '+name)
        output(expr,port)
    output(node(m,u.MaterialExpressionConstant,-255,-110,r=.94),prop.MP_ROUGHNESS)
    output(node(m,u.MaterialExpressionConstant,-255,-20,r=.14),prop.MP_SPECULAR)
    finish(m)


def terrain(site):
    m=graph('M_Site')
    settings(m,blend_mode=u.BlendMode.BLEND_MASKED,opacity_mask_clip_value=.5)
    diffuse=node(m,u.MaterialExpressionTextureSample,-1150,-620,texture=site,
                 sampler_type=u.MaterialSamplerType.SAMPLERTYPE_MASKS)
    uv=node(m,u.MaterialExpressionTextureCoordinate,-1120,-200)
    depth=node(m,u.MaterialExpressionPixelDepth,-1110,180)
    def function(name,code,inputs,y,output_type):
        expression=node(m,u.MaterialExpressionCustom,-520,y,code=code,description=name,
                         output_type=output_type,inputs=[settings(u.CustomInput(),input_name=k) for k,_ in inputs])
        for k,n in inputs:
            if not edit.connect_material_expressions(n,'',expression,k):
                raise ValueError('Missing argument '+k)
        return expression
    mask=function('Spherical handoff',"""
        float2 border=min(Tex,1.-Tex);
        float weight=smoothstep(0.,.055,min(border.x,border.y))*(1.-smoothstep(110000.,560000.,Depth));
        float hash=frac(52.982*frac(dot(floor(Parameters.SvPosition.xy),float2(.06711056,.00583715))));
        return step(hash+.00001,weight);
        """,[('Tex',uv),('Depth',depth)],210,u.CustomMaterialOutputType.CMOT_FLOAT1)
    tint=function('Reduce floodlight spill',"""
        float2 pos=Tex*20480.-float2(16828.3875,11458.4562);
        float r=length(pos);
        float2 seams=abs(frac(pos/4.8)-.5);
        float joint=smoothstep(.486,.499,max(seams.x,seams.y));
        float3 concrete=float3(.147,.141,.137)*(1.-.34*joint);
        float lane=(1.-smoothstep(.085,.16,abs(abs(pos.x)-16.75)))*step(0.,sin(pos.y*.65));
        concrete=lerp(concrete,float3(.59,.41,.09),lane);
        float3 color=lerp(concrete,.25*Albedo,smoothstep(45.,61.,max(abs(pos.x),abs(pos.y))));
        return color*(1.-Spill*(.31+.66*smoothstep(55.,215.,r)));
        """,[('Tex',uv),('Albedo',diffuse),('Spill',node(m,u.MaterialExpressionScalarParameter,-1130,410,
             parameter_name='Spill',default_value=0.))],-350,u.CustomMaterialOutputType.CMOT_FLOAT3)
    output(tint,prop.MP_BASE_COLOR)
    output(mask,prop.MP_OPACITY_MASK)
    output(node(m,u.MaterialExpressionConstant,-255,-105,r=.94),prop.MP_ROUGHNESS)
    finish(m)


def planet(day,weather,site,region):
    m=graph('M_Planet',True)
    entries=[('ToEye',node(m,u.MaterialExpressionCameraVectorWS,-1080,-1050))]
    for i,(name,values) in enumerate([
        ('Radial',(0.,0.,1.)),('Solar',(0.,1.,0.)),('Observer',(.014,6378.1366,12.)),
        ('Geo',(.2394574,1.4002846,0.)),('Flow',(0.,0.,1.)),('Storm',(0.,0.,0.)),
        ('Airlight',(0.,0.,0.)),('Coastal',(0.,0.,0.))]):
        entries.append((name,node(m,u.MaterialExpressionVectorParameter,-1080,-840+i*265,
                        parameter_name=name,default_value=u.LinearColor(*values,1.))))
    for i,(name,tex) in enumerate([('Albedo',day),('AirMass',weather),('Detail',site),('Region',region)]):
        sampler=u.MaterialSamplerType.SAMPLERTYPE_MASKS if tex!=day else u.MaterialSamplerType.SAMPLERTYPE_COLOR
        if tex==weather:
            sampler=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR
        entries.append((name,node(m,u.MaterialExpressionTextureObjectParameter,-1050,540+i*360,
                            parameter_name=name,texture=tex,sampler_type=sampler)))
    custom=node(m,u.MaterialExpressionCustom,-480,0,
                code=(ROOT/'desktop/Shaders/Planet.ush').read_text(),
                description='SITARA Earth and atmosphere',
                output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
                inputs=[settings(u.CustomInput(),input_name=k) for k,_ in entries])
    for k,n in entries:
        if not edit.connect_material_expressions(n,'',custom,k):
            raise ValueError('Failed to bind '+k)
    output(custom,prop.MP_EMISSIVE_COLOR)
    finish(m)


entry_only=os.environ.get('SITARA_ENTRY_ONLY')=='1'
room_only=os.environ.get('SITARA_ROOM_ONLY')=='1'
planet_only=os.environ.get('SITARA_PLANET_ONLY')=='1'
if planet_only:
    planet(image('T_Day'),image('T_Weather',True),image('T_SHAR',True),image('T_Region',True))
if entry_only or (not room_only and not planet_only):
    entry_light(image('T_Ripples',True))
if not entry_only and not room_only and not planet_only:
    lift()
    visor()
    descent()
    ocean(image('T_Ripples',True))
if not entry_only and not planet_only and (room_only or os.environ.get('SITARA_RECOVERY_ONLY')!='1'):
    mission_room()
if not entry_only and not room_only and not planet_only and os.environ.get('SITARA_RECOVERY_ONLY')!='1':
    day=image('T_Day')
    site=image('T_SHAR',True)
    weather=image('T_Weather',True)
    paint()
    outline()
    studio()
    panel(day)
    fog_cards(image("T_Mist",True))
    grove(image("T_Grove",True))
    terrain(site)
    planet(day,weather,site,image('T_Region',True))
u.log('SITARA materials ready')
