# Level 7 skyline: nine city blocks built from the building models in assets/city-real ("Buildings Front" by Zambur, "Realistic chicago buildings" and
# "London, Kinnaird House" by 99.Miles, CC BY 4.0). Storeys are repeated along their own floor lines. sky_atlas.png is the eight 512 px pictures side by side
# (row 1: front 0, 3, 6, 9; row 2: chicago 2, 6, london 0, 2). Put it in <SKYOUT>/skytex, set SKYOUT, run in background Blender, then SKY=<out>/sky_raw.glb node tools/dawn.mjs skyline
import bpy, bmesh, mathutils, math, traceback, numpy as np, random
import os; R=os.path.abspath(os.path.join(os.path.dirname(__file__),"../../assets/city-real"))+"/"; O=os.environ["SKYOUT"]+"/"
V=mathutils.Vector; Mx=mathutils.Matrix
try:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  im=bpy.data.images.load(O+'skytex/sky_atlas.png'); W,H=im.size; px=np.array(im.pixels[:],dtype=np.float32).reshape(H,W,4)
  lum=px[...,:3]@np.array([.3,.59,.11],dtype=np.float32)
  def at(u,v): return lum[min(H-1,max(0,int(v*H))),min(W-1,max(0,int(u*W)))]
  TILE={'Building_2':(0,0),'Building_1':(1,0),'Building_3':(2,0),'Buidling_4':(3,0),'BLACK_BUILD':(0,1),'Building':(1,1),'London_Building':(2,1)}
  src={}
  def grab(file,ratio=None):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=R+file+'.glb')
    for o in list(set(bpy.data.objects)-before):
      if o.type!='MESH': continue
      n=o.data.materials[0].name
      if n in TILE:
        m=o.modifiers.new('d','DECIMATE'); m.ratio={'London_Building':.085,'BLACK_BUILD':.35,'Building':.8}.get(n,.5); bpy.context.view_layer.update()
        me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world)
        b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-4); uv=b.loops.layers.uv.active; c,r=TILE[n]
        for f in b.faces:
          for l in f.loops: q=l[uv].uv; l[uv].uv=((c+min(.998,max(.002,q.x)))/4,1-(r+1-min(.998,max(.002,q.y)))/2)
        src[n]=b; print(n,len(b.faces),flush=True)
    for o in list(set(bpy.data.objects)-before): bpy.data.objects.remove(o)
  grab('front'); grab('chicago'); grab('london')
  def cut(b,z,keep):  # keep +1 above, -1 below
    bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=V((0,0,z)),plane_no=V((0,0,1)),clear_inner=keep>0,clear_outer=keep<0,dist=1e-4)
  def stack(b,a,c,n):
    out=[]; lo=b.copy(); cut(lo,c,-1); out.append((lo,0,0)); h=c-a
    for i in range(1,n+1): m=b.copy(); cut(m,a,1); cut(m,c,-1); out.append((m,h*i,i))
    t=b.copy(); cut(t,c,1); out.append((t,h*n,n)); return out
  def simplify(b,ang):
    e=bmesh.ops.dissolve_limit(b,angle_limit=math.radians(ang),use_dissolve_boundaries=False,verts=b.verts,edges=b.edges,delimit={'UV'}); bmesh.ops.triangulate(b,faces=b.faces)
  kit=[]
  def emit(name,parts):
    vs=[];fs=[];uvs=[];cols=[];
    for b,M,fid in parts:
      uv=b.loops.layers.uv.active; bm=len(vs); b.verts.index_update(); vs+=[ (M@v.co)[:] for v in b.verts]; b.normal_update()
      for f in b.faces:
        fs.append([bm+v.index for v in f.verts]); uvs+=[l[uv].uv[:] for l in f.loops]; cols+=[fid(f,uv)]*len(f.loops)
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.array(uvs,dtype=np.float32).ravel())
    a=me.color_attributes.new('Color','FLOAT_COLOR','CORNER'); a.data.foreach_set('color',np.array(cols,dtype=np.float32).ravel()); me.update(); me.validate()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); kit.append(o); z=[v[2] for v in vs]; g=sum(1 for c in cols[::3] if c[0]>.5); print('KIT',name,'tris',len(me.loop_triangles) or len(fs),'glass',g,'size',[round(max(v[i] for v in vs)-min(v[i] for v in vs),1) for i in range(3)],'z',round(min(z),1),flush=True)
  b=src['Building_3']; X=sorted(v.co.x for v in b.verts); wx=X[len(X)//2]; bmesh.ops.delete(b,geom=[f for f in b.faces if f.calc_center_median().x<wx-1.2 and f.calc_center_median().z<9],context='FACES')
  def quad(b,uv,pts,uvp):
    f=b.faces.new([b.verts.new(p) for p in pts])
    for l,q in zip(f.loops,uvp): l[uv].uv=q
  def rnd(*k): return random.Random(str(k)).random()
  def roof(x,y,z,t=(1.60,1.62)): # flat tar roof, taken from the scanned roof picture
    b=bmesh.new(); uv=b.loops.layers.uv.new('UVMap'); q=[b.verts.new(p) for p in [(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]]; f=b.faces.new(q)
    for l,(u,v) in zip(f.loops,[(.27,.27*0+.40),(.33,.40),(.33,.47),(.27,.47)]): l[uv].uv=(u,v)
    return b
  def tower(name,key,a,c,n,ang,pitch):
    b=src[key]; ys=[v.co.y for v in b.verts]; cy=(min(ys)+max(ys))/2; w=sorted(abs(v.co.y-cy) for v in b.verts)[int(len(b.verts)*.9)]; xs=sorted(v.co.x for v in b.verts); wall=xs[len(xs)//2]; half=(max(ys)-min(ys))/2; parts=[]
    top=max(v.co.z for v in b.verts)+(c-a)*n
    for (p,dz,i) in stack(b,a,c,n):
      simplify(p,ang)
      for s in range(4):
        M=Mx.Rotation(math.pi/2*s,4,'Z')@Mx.Translation(V((-half-wall+.6,-cy,dz)))
        def fid(f,uv,s=s,i=i):
          m=f.calc_center_median(); u=sum((l[uv].uv for l in f.loops),V((0,0)))/len(f.loops); g=1. if f.normal.x<-.9 and f.calc_area()>.6 and at(u.x,u.y)>.62 and m.x>{'Buidling_4':-2.7,'Building_1':.3,'Building_3':.2}[key] else 0.
          return (g,.02+.96*rnd(name,s,i,round((m.y-cy)/(half*.66)),math.floor(m.z/pitch)),0,1)
        parts.append((p,M,fid))
    r=roof(half-.5,half-.5,top-1.2); parts.append((r,Mx(),lambda f,uv:(0,0,0,1))); emit(name,parts)
  tower('dark1','Buidling_4',5.7,17.5,1,6,6.0); tower('dark2','Buidling_4',5.7,17.5,2,6,6.0); tower('pale1','Building_1',12.5,19.6,1,6,6.9); tower('pale3','Building_1',12.5,19.6,3,6,6.9); tower('brick1','Building_3',8.9,14.,1,6,5.1); tower('brick3','Building_3',8.9,14.,3,6,5.1)
  def chi(name,key,a,c,n,k,ang):
    b=src[key]; X=[v.co.x for v in b.verts]; Y=[v.co.y for v in b.verts]; zl=min(v.co.z for v in b.verts); parts=[]
    for (p,dz,i) in stack(b,a,c,n):
      simplify(p,ang); M=Mx.Scale(k,4)@Mx.Translation(V((-(min(X)+max(X))/2,-(min(Y)+max(Y))/2,dz-zl))); parts.append((p,M,lambda f,uv,i=i:(0,rnd(name,i),0,1)))
    if key=='BLACK_BUILD':
      w=bmesh.new(); uv=w.loops.layers.uv.new('UVMap'); x,y=(max(X)-min(X))/2*k-.6,(max(Y)-min(Y))/2*k-.2; h=(max(v.co.z for v in b.verts)-zl+(c-a)*n)*k-1.4; U=[(.37,.36),(.41,.36),(.41,.49),(.37,.49)]
      quad(w,uv,[(x,y,0),(-x,y,0),(-x,y,h),(x,y,h)],U); quad(w,uv,[(x,-y+1.3,0),(x,y,0),(x,y,h),(x,-y+1.3,h)],U); quad(w,uv,[(-x,y,0),(-x,-y+1.3,0),(-x,-y+1.3,h),(-x,y,h)],U); w.faces.ensure_lookup_table(); parts.append((w,Mx(),lambda f,uv:(0,0,0,1)))
    emit(name,parts)
  chi('blue2','BLACK_BUILD',46.8,61.1,2,.30,4); chi('cream2','Building',34.0,50.9,2,.30,4); chi('stone','London_Building',30,30.001,0,1.15,1)
  # look
  sc=bpy.context.scene; m=bpy.data.materials.new('sky'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'; sp=nt.nodes.new('ShaderNodeSeparateColor'); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; d=nt.nodes.new('ShaderNodeBsdfDiffuse'); ou=nt.nodes.new('ShaderNodeOutputMaterial')
  nt.links.new(vc.outputs[0],sp.inputs[0]); nt.links.new(sp.outputs[0],mx.inputs[0]); nt.links.new(t.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(1,.6,.05,1); nt.links.new(mx.outputs[2],d.inputs[0]); nt.links.new(d.outputs[0],ou.inputs[0])
  for o in kit: o.data.materials.append(m)
  bpy.ops.object.select_all(action='DESELECT')
  for o in kit: o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=O+'sky_raw.glb',use_selection=True,export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_active_vertex_color_when_no_material=True,export_animations=False)
  for i,o in enumerate(kit): o.location=((i%5)*48,-(i//5)*0,(i//5)*-62) if 0 else ((i-4)*40,0,0)
  sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=12; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=6; sc.render.resolution_x=2000; sc.render.resolution_y=420
  w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
  for q in w.node_tree.nodes:
    if q.type=='BACKGROUND': q.inputs[0].default_value=(1,1,1,1); q.inputs[1].default_value=1.3
  cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=370; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.clip_end=2000
  for k,a in enumerate([.6,3.6]):
    # turn each building, not the row
    for o in kit: o.rotation_euler=(0,0,a)
    v=V((0,-1,.22)).normalized(); co.location=V((0,0,26))+v*600; co.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=O+f'kit_{k}.png'; bpy.ops.render.render(write_still=True)
except Exception: traceback.print_exc()
print('DONE',flush=True)
