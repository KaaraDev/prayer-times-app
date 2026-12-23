// A path tracer in WebGL 2: light bounces about the prayer hall the way it
// does in a real room, so the white vault takes the turquoise of the carpet
// and the walls carry the light of the windows into the corners.
//
// Three kinds of light are sampled at every bounce: the sky and town through
// the windows (`portals`, rectangles), the sun, and the lamps (`lights`,
// spheres and rectangles). What lies outside comes from a panorama in linear
// light (see studio.panorama). Surfaces are diffuse under a glossy coat, or
// metal. Everything is in metres, in the frame of hall/room.js.
import { buildBvh } from "./bvh.js";

const W = 2048;
const VERT = "#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }";

const TRACE = (n) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define PORTALS ${n.portals}
#define LIGHTS ${n.lights}
layout(location=0) out vec4 outColour;
uniform sampler2D tTri,tAttr,tNode,tMat,tLight,tEnv; uniform sampler2DArray tMaps;
uniform vec2 uSize,uCentre; uniform float uF; uniform vec3 uEye; uniform mat3 uLook; uniform uint uPass; uniform int uBounces;
uniform bool uGuide; uniform vec4 uPortalO[PORTALS]; uniform vec3 uPortalU[PORTALS],uPortalV[PORTALS]; // o.w: 0
uniform vec3 uTint,uSunDir,uSunColour,uLightGain; uniform float uSunSpread,uEnvTurn,uClamp,uEnvGain;
const float PI=3.14159265359;

uint state;
uint pcg(){ state=state*747796405u+2891336453u; uint w=((state>>((state>>28u)+4u))^state)*277803737u; return (w>>22u)^w; }
float rnd(){ return float(pcg()>>8u)*(1./16777216.); }
vec4 at(sampler2D t,int i){ return texelFetch(t,ivec2(i%${W},i/${W}),0); }

struct Hit{ float t; int tri; vec2 b; };
bool slab(vec3 lo,vec3 hi,vec3 o,vec3 inv,float far,out float near){ vec3 a=(lo-o)*inv,b=(hi-o)*inv,mn=min(a,b),mx=max(a,b); near=max(max(mn.x,mn.y),max(mn.z,0.)); return near<=min(min(mx.x,mx.y),min(mx.z,far)); }
bool tri(int i,vec3 o,vec3 d,inout Hit h){
  vec3 a=at(tTri,i*3).xyz,e1=at(tTri,i*3+1).xyz,e2=at(tTri,i*3+2).xyz,p=cross(d,e2); float det=dot(e1,p); if(abs(det)<1e-12) return false;
  float q=1./det; vec3 s=o-a; float u=dot(s,p)*q; if(u<0.||u>1.) return false; vec3 r=cross(s,e1); float v=dot(d,r)*q; if(v<0.||u+v>1.) return false;
  float t=dot(e2,r)*q; if(t<=1e-5||t>=h.t) return false; h=Hit(t,i,vec2(u,v)); return true;
}
// The nearest triangle along a ray, or with any=true the first one found.
bool trace(vec3 o,vec3 d,bool any,inout Hit h){
  vec3 inv=1./(d+vec3(equal(d,vec3(0.)))*1e-20); int stack[40]; int sp=0,node=0; bool found=false; float near;
  for(int guard=0;guard<4000;guard++){
    vec4 a=at(tNode,node*2),b=at(tNode,node*2+1); int first=int(a.w),count=int(b.w);
    if(count>0){ for(int k=0;k<count;k++) if(tri(first+k,o,d,h)){ found=true; if(any) return true; } }
    else {
      vec4 la=at(tNode,first*2),lb=at(tNode,first*2+1),ra=at(tNode,first*2+2),rb=at(tNode,first*2+3); float n1,n2; bool h1=slab(la.xyz,lb.xyz,o,inv,h.t,n1),h2=slab(ra.xyz,rb.xyz,o,inv,h.t,n2);
      if(h1&&h2){ bool swap=n2<n1; if(sp<39) stack[sp++]=first+(swap?0:1); node=first+(swap?1:0); continue; }
      if(h1){ node=first; continue; } if(h2){ node=first+1; continue; }
    }
    if(sp==0) break; node=stack[--sp];
  }
  return found;
}

vec3 outside(vec3 d){ float a=atan(d.z,d.x)+uEnvTurn; return textureLod(tEnv,vec2(a/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5),0.).rgb*uEnvGain; }
mat3 frame(vec3 n){ float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),b=n.x*n.y*a; return mat3(vec3(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3(b,s+n.y*n.y*a,-n.y),n); }
vec3 oct(vec2 e){ vec3 v=vec3(e,1.-abs(e.x)-abs(e.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }

struct Surface{ vec3 p,n,g,albedo,f0,emit; float rough; bool metal,lamp; };
Surface surface(Hit h,vec3 o,vec3 d,float cone){
  Surface s; s.p=o+d*h.t; vec4 a=at(tTri,h.tri*3); vec3 e1=at(tTri,h.tri*3+1).xyz,e2=at(tTri,h.tri*3+2).xyz; s.g=normalize(cross(e1,e2)); if(dot(s.g,d)>0.) s.g=-s.g;
  vec4 A=at(tAttr,h.tri*3),B=at(tAttr,h.tri*3+1),C=at(tAttr,h.tri*3+2); float w=1.-h.b.x-h.b.y; s.n=normalize(oct(A.xy)*w+oct(B.xy)*h.b.x+oct(C.xy)*h.b.y); if(dot(s.n,s.g)<0.) s.n=-s.n;
  vec2 uv=A.zw*w+B.zw*h.b.x+C.zw*h.b.y; int m=int(a.w); vec4 m0=at(tMat,m*4),m1=at(tMat,m*4+1),m2=at(tMat,m*4+2),m3=at(tMat,m*4+3);
  s.albedo=m0.rgb; s.rough=m1.w; s.emit=m1.rgb; s.metal=m2.x>.5; s.lamp=m2.w>.5; s.f0=s.metal?m0.rgb:vec3(.04)*m2.z;
  if(m0.w>=0.){ // a map: colour in rgb, height in a
    vec2 q=uv/m3.xy; float px=1024.*cone*h.t/(m3.x*max(.15,abs(dot(s.g,d)))),lod=log2(max(px,1.))-.5; vec4 c=textureLod(tMaps,vec3(q,m0.w),lod); vec3 col=pow(c.rgb,vec3(2.2)); s.albedo*=col; if(s.metal) s.f0=s.albedo; s.emit*=col;
    if(m3.z!=0.&&lod<3.5){ float e=1./1024.*max(1.,exp2(lod)); float hx=textureLod(tMaps,vec3(q+vec2(e,0.),m0.w),lod).a-textureLod(tMaps,vec3(q-vec2(e,0.),m0.w),lod).a,hy=textureLod(tMaps,vec3(q+vec2(0.,e),m0.w),lod).a-textureLod(tMaps,vec3(q-vec2(0.,e),m0.w),lod).a;
      vec2 du=B.zw-A.zw,dv=C.zw-A.zw; float det=du.x*dv.y-du.y*dv.x; if(abs(det)>1e-12){ vec3 T=normalize((e1*dv.y-e2*du.y)/det),Bt=normalize((e2*du.x-e1*dv.x)/det); s.n=normalize(s.n-(T*hx/m3.x+Bt*hy/m3.y)*m3.z/(2.*e)); if(dot(s.n,s.g)<.05) s.n=normalize(s.n+s.g*(.05-dot(s.n,s.g))); }
    }
    if(m3.w>0.) s.rough=clamp(s.rough+(c.a-.5)*m3.w,.03,1.);
  }
  if(dot(s.n,-d)<.02) s.n=normalize(s.n-d*(.02-dot(s.n,-d)));
  return s;
}
vec3 fresnel(vec3 f0,float c){ return f0+(1.-f0)*pow(1.-c,5.); }
float G1(float a2,float c){ return 2.*c/(c+sqrt(a2+(1.-a2)*c*c)); }
// Light arriving from l, times the surface's answer and the cosine.
vec3 answer(Surface s,vec3 v,vec3 l,bool gloss){
  float nl=dot(s.n,l); if(nl<=0.||dot(s.g,l)<=0.) return vec3(0.); float nv=max(dot(s.n,v),1e-3); vec3 h=normalize(l+v); vec3 F=fresnel(s.f0,max(dot(h,v),0.)); vec3 r=s.metal?vec3(0.):s.albedo*(1.-F)/PI;
  if(gloss){ float a=s.rough*s.rough,a2=a*a,nh=max(dot(s.n,h),0.),q=nh*nh*(a2-1.)+1.; r+=F*(a2/(PI*q*q))*G1(a2,nl)*G1(a2,nv)/(4.*nl*nv); }
  return r*nl;
}
vec3 bounded(vec3 c,float m){ float l=max(c.r,max(c.g,c.b)); return l>m?c*(m/l):c; }

#if LIGHTS > 0
// A point on a lamp picked by its power: the way there, and its light times the
// solid angle it fills.
bool lamp(vec3 o,out vec3 l,out float d,out vec3 c,out float p){
  float r=rnd(); int lo=0,hi=LIGHTS-1; for(int k=0;k<9;k++){ if(lo>=hi) break; int m=(lo+hi)/2; if(at(tLight,m*4+3).x<r) lo=m+1; else hi=m; }
  vec4 A=at(tLight,lo*4),B=at(tLight,lo*4+1),C=at(tLight,lo*4+2),D=at(tLight,lo*4+3); float weight; p=D.y;
  if(A.w>0.){ vec3 q=A.xyz-o; float dc=length(q),ct=sqrt(max(0.,1.-A.w*A.w/(dc*dc))),z=1.-rnd()*(1.-ct),a=6.2831853*rnd(),sn=sqrt(max(0.,1.-z*z)); l=frame(q/dc)*vec3(cos(a)*sn,sin(a)*sn,z); d=dc-A.w*1.02; weight=6.2831853*(1.-ct); }
  else { vec3 q=A.xyz+B.xyz*rnd()+C.xyz*rnd()-o; float d2=dot(q,q); d=sqrt(d2); l=q/d; weight=max(0.,-dot(cross(B.xyz,C.xyz),l))/max(d2,.002); d-=2e-3; }
  c=vec3(B.w,C.w,D.w)*weight; return weight>0.&&d>0.;
}
#endif

vec3 direct(Surface s,vec3 v,bool gloss){
  vec3 sum=vec3(0.),o=s.p+s.g*2e-4; Hit h;
  // Windows, each in proportion to how large it looks from here.
  float w[PORTALS],total=0.; for(int i=0;i<PORTALS;i++){ vec3 c=uPortalO[i].xyz+.5*(uPortalU[i]+uPortalV[i])-s.p,n=cross(uPortalU[i],uPortalV[i]); float d2=dot(c,c); float k=abs(dot(n,c))/(d2*sqrt(d2)+1.); vec3 e=c+sign(dot(s.n,uPortalV[i]))*.5*uPortalV[i]+sign(dot(s.n,uPortalU[i]))*.5*uPortalU[i]; w[i]=dot(s.n,e)>0.?k+1e-4:0.; total+=w[i]; }
  if(total>0.){ float r=rnd()*total; int i=0; for(;i<PORTALS-1;i++){ r-=w[i]; if(r<0.) break; }
    vec3 q=uPortalO[i].xyz+uPortalU[i]*rnd()+uPortalV[i]*rnd()-o,n=cross(uPortalU[i],uPortalV[i]); float d2=dot(q,q),d=sqrt(d2); vec3 l=q/d; vec3 a=answer(s,v,l,gloss);
    if(w[i]>0.&&max(a.r,max(a.g,a.b))>0.){ h.t=d; if(!trace(o,l,true,h)) sum+=a*outside(l)*uTint*abs(dot(n,l))/d2*(total/w[i]); } }
  if(uSunColour.r>0.){ mat3 f=frame(uSunDir); float a=6.2831853*rnd(),r=uSunSpread*sqrt(rnd()); vec3 l=normalize(uSunDir+(f[0]*cos(a)+f[1]*sin(a))*r); vec3 k=answer(s,v,l,gloss); if(max(k.r,max(k.g,k.b))>0.){ h.t=1e3; if(!trace(o,l,true,h)) sum+=k*uSunColour*uTint; } }
  #if LIGHTS > 0
  if(uLightGain.r>0.){ // eight lamps are looked at, by their power, and one of them asked: likely the one that does most here
    float total=0.,chosen=0.; vec3 bl,bc; float bd;
    for(int k=0;k<8;k++){ vec3 l,c; float d,p; if(!lamp(o,l,d,c,p)) continue; float t=max(c.r,max(c.g,c.b))*max(0.,dot(s.n,l)); if(t<=0.) continue; float w=t/p; total+=w; if(rnd()*total<w){ chosen=t; bl=l; bc=c; bd=d; } }
    if(chosen>0.){ vec3 a=answer(s,v,bl,gloss); if(max(a.r,max(a.g,a.b))>0.){ h.t=bd; if(!trace(o,bl,true,h)) sum+=a*bc*uLightGain*total/(8.*chosen); } }
  }
  #endif
  return sum;
}
// Panes the ray meets before t: from inside they mirror a little of the room.
bool pane(vec3 o,vec3 d,float t,out float at_,out vec3 n){ at_=t; bool f=false; for(int i=0;i<PORTALS;i++){ vec3 u=uPortalU[i],v=uPortalV[i],m=normalize(cross(u,v)); float k=dot(m,d); if(abs(k)<1e-5) continue; float s=dot(uPortalO[i].xyz-o,m)/k; if(s<1e-3||s>=at_) continue; vec3 q=o+d*s-uPortalO[i].xyz; float a=dot(q,u)/dot(u,u),b=dot(q,v)/dot(v,v); if(a<0.||a>1.||b<0.||b>1.) continue; at_=s; n=k>0.?-m:m; f=true; } return f; }

void main(){
  uvec2 px=uvec2(gl_FragCoord.xy); state=px.x*1973u+px.y*9277u*4099u+uPass*26699u*7919u; pcg(); state^=uPass*0x9E3779B9u; pcg();
  // A tent filter a pixel and a half wide.
  float jx=rnd()*2.,jy=rnd()*2.; vec2 j=vec2(jx<1.?sqrt(jx)-1.:1.-sqrt(2.-jx),jy<1.?sqrt(jy)-1.:1.-sqrt(2.-jy))*.8;
  vec2 q=gl_FragCoord.xy+j; vec3 d=normalize(uLook*vec3((q.x-uCentre.x)/uF,(q.y-uCentre.y)/uF,1.)),o=uEye,sum=vec3(0.),keep=vec3(1.); bool seen=true; float cone=1./uF;
  for(int bounce=0;bounce<uBounces;bounce++){
    Hit h; h.t=1e4; h.tri=-1; bool hit=trace(o,d,false,h);
    if(seen){ float t; vec3 n; if(pane(o,d,h.t,t,n)){ float c=abs(dot(n,d)),F=.05+.95*pow(1.-c,5.); if(!uGuide&&rnd()<F){ o=o+d*t+n*1e-3; d=reflect(d,n); continue; } } }
    if(!hit&&uGuide){ outColour=vec4(1.,1.,1.,-5.); return; }
    if(!hit){ if(seen) sum+=keep*(bounce==0?outside(d)*uTint:bounded(outside(d)*uTint,uClamp)); break; }
    Surface s=surface(h,o,d,cone); vec3 v=-d;
    if(uGuide){ outColour=vec4(s.metal?vec3(.5):max(s.albedo,vec3(.02)),dot(s.n,vec3(.5,.31,.19))+h.t*.05+(s.lamp?9.:0.)); return; }
    if(s.lamp){ if(seen) sum+=bounce==0?keep*s.emit*uLightGain:bounded(keep*s.emit*uLightGain,uClamp); break; }
    sum+=keep*s.emit; // screens and lit panels: too weak to be sampled
    bool gloss=s.rough>.22; vec3 l=direct(s,v,gloss); sum+=bounce==0?keep*bounded(l,uClamp*4.):bounded(keep*l,uClamp);
    // On: off the coat, or into the body of the material.
    float nv=max(dot(s.n,v),1e-3); vec3 F=fresnel(s.f0,nv); float pf=s.metal?1.:clamp(max(F.r,max(F.g,F.b))*1.5,.04,.7);
    if(rnd()<pf){ float a=s.rough*s.rough; mat3 f=frame(s.n); vec3 vl=vec3(dot(v,f[0]),dot(v,f[1]),dot(v,f[2])),vh=normalize(vec3(a*vl.xy,max(vl.z,1e-3))); float r=sqrt(rnd()),ph=6.2831853*rnd(); mat3 g=frame(vh); vec2 k=r*vec2(cos(ph),sin(ph)); float z=.5*(1.+vh.z); k.y=mix(sqrt(max(0.,1.-k.x*k.x)),k.y,z); vec3 T=vh.z<.9999?normalize(cross(vec3(0.,0.,1.),vh)):vec3(1.,0.,0.),Bt=cross(vh,T); vec3 nh=k.x*T+k.y*Bt+sqrt(max(0.,1.-dot(k,k)))*vh; vec3 hh=normalize(vec3(a*nh.xy,max(1e-5,nh.z))); hh=f*hh; d=reflect(-v,hh); float nl=dot(s.n,d); if(nl<=0.||dot(s.g,d)<=0.) break; keep*=fresnel(s.f0,max(dot(hh,v),0.))*G1(a*a,nl)/pf; seen=!gloss; cone+=a*.3; }
    else { float r=sqrt(rnd()),a=6.2831853*rnd(); d=frame(s.n)*vec3(r*cos(a),r*sin(a),sqrt(max(0.,1.-r*r))); if(dot(s.g,d)<=0.) break; keep*=s.albedo*(1.-F)/(1.-pf); seen=false; cone=.3; }
    o=s.p+s.g*2e-4; if(bounce>1){ float k=clamp(max(keep.r,max(keep.g,keep.b)),.05,.98); if(rnd()>k) break; keep/=k; }
  }
  if(any(isnan(sum))||any(isinf(sum))) sum=vec3(0.); outColour=vec4(sum,1.);
}`;

// Takes the grain out of the light without touching what is drawn on the
// surfaces: the picture is divided by their colour, averaged over neighbours
// that lie on the same surface and are about as bright, and multiplied again.
const SMOOTH = `#version 300 es
precision highp float; uniform sampler2D tLight,tGuide; uniform int uStep; uniform bool uFirst,uLast; uniform float uEdge; out vec4 o;
float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(tLight,0); vec4 g=texelFetch(tGuide,p,0); vec3 k=max(g.rgb,vec3(.03)),c=texelFetch(tLight,p,0).rgb; if(uFirst) c/=k;
  // How bright it is round here, so that one stray pixel does not count as an edge.
  float m=0.,mw=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 q=clamp(p+ivec2(x,y),ivec2(0),size-1); vec3 a=texelFetch(tLight,q,0).rgb; if(uFirst) a/=max(texelFetch(tGuide,q,0).rgb,vec3(.03)); m+=lum(a); mw++; } m/=mw;
  const float K[3]=float[3](.375,.25,.0625); vec3 s=vec3(0.); float w=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ ivec2 q=clamp(p+ivec2(x,y)*uStep,ivec2(0),size-1); vec4 gq=texelFetch(tGuide,q,0); vec3 a=texelFetch(tLight,q,0).rgb; if(uFirst) a/=max(gq.rgb,vec3(.03)); float d=(lum(a)-m)/(uEdge*(m+.002)),n=(gq.a-g.a)/.02; vec3 dc=gq.rgb-g.rgb; float e=K[abs(x)]*K[abs(y)]*exp(-d*d-n*n-dot(dc,dc)*18.); s+=a*e; w+=e; }
  c=w>1e-5?s/w:c; if(uLast) c*=k; o=vec4(c,1.); }`;
let smoothing;
function smooth(gl, light, guide, w, h) {
  smoothing ??= { p: program(gl, SMOOTH), fbo: gl.createFramebuffer() }; const { p, fbo } = smoothing, make = (data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
  gl.activeTexture(gl.TEXTURE0); const g = make(guide); let a = make(light), b = make(null); const steps = [[1, .5], [2, .35], [4, .2]];
  gl.useProgram(p); gl.uniform1i(gl.getUniformLocation(p, "tLight"), 0); gl.uniform1i(gl.getUniformLocation(p, "tGuide"), 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
  steps.forEach(([step, edge], i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b, 0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(gl.getUniformLocation(p, "uStep"), step); gl.uniform1f(gl.getUniformLocation(p, "uEdge"), edge); gl.uniform1i(gl.getUniformLocation(p, "uFirst"), i === 0 ? 1 : 0); gl.uniform1i(gl.getUniformLocation(p, "uLast"), i === steps.length - 1 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); [a, b] = [b, a]; });
  const out = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out); [a, b, g].forEach(t => gl.deleteTexture(t)); return out;
}

const program = (gl, fragment) => {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); p.shaders = [...(p.shaders || []), s]; }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((p.shaders.map(s => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(p)).slice(0, 900));
  return p;
};

// scene: { pos, normal, uv, material } per triangle corner, materials, maps
// (canvases 1024 x 1024), portals [{ o, u, v }], lights (see hall/room.js).
export function createTracer(scene) {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
  if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) throw new Error("Grafikkarte kann keine Fließkomma-Bilder mischen"); gl.getExtension("OES_texture_float_linear");
  const t0 = performance.now(), { nodes, order, depth } = buildBvh(scene.pos), n = order.length;
  const data = (array) => { const h = Math.ceil(array.length / 4 / W) || 1, full = new Float32Array(W * h * 4); full.set(array); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, h, 0, gl.RGBA, gl.FLOAT, full); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
  const T = new Float32Array(n * 12), A = new Float32Array(n * 12), { pos, normal, uv, material } = scene;
  const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; return z < 0 ? [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)] : [x, y]; };
  order.forEach((i, j) => {
    const p = i * 9; for (let k = 0; k < 3; k++) { T[j * 12 + k] = pos[p + k]; T[j * 12 + 4 + k] = pos[p + 3 + k] - pos[p + k]; T[j * 12 + 8 + k] = pos[p + 6 + k] - pos[p + k]; }
    T[j * 12 + 3] = material[i];
    for (let c = 0; c < 3; c++) { const [a, b] = oct(normal[p + c * 3], normal[p + c * 3 + 1], normal[p + c * 3 + 2]); A.set([a, b, uv[i * 6 + c * 2], uv[i * 6 + c * 2 + 1]], j * 12 + c * 4); }
  });
  const mats = scene.materials.flatMap(m => [...m.colour, m.map ?? -1, ...(m.emit || [0, 0, 0]), m.rough ?? .8, m.metal ? 1 : 0, 0, m.coat ?? 1, m.lamp ? 1 : 0, ...(m.size || [1, 1]), m.bump ?? 0, m.vary ?? 0]);
  // The lamps with their power and running share; the cove along the vault
  // (lights marked `up`) can be dimmed apart from the rest.
  const lampData = (cove) => {
    const L = scene.lights.map(l => (l.up ? { ...l, colour: l.colour.map(x => x * cove) } : l)), power = L.map(l => (l.r ? 4 * Math.PI * l.r * l.r : new Float32Array(3).map((_, k) => l.u[(k + 1) % 3] * l.v[(k + 2) % 3] - l.u[(k + 2) % 3] * l.v[(k + 1) % 3]).reduce((s, x) => s + x * x, 0) ** .5) * (l.colour[0] + l.colour[1] + l.colour[2])), whole = power.reduce((a, b) => a + b, 0) || 1; let run = 0;
    return L.flatMap((l, i) => { run += power[i] / whole; const [r, g, b] = l.colour; return [...l.o, l.r || 0, ...(l.u || [0, 0, 0]), r, ...(l.v || [0, 0, 0]), g, i === L.length - 1 ? 2 : run, power[i] / whole, 0, b]; });
  };
  let coveNow = 1;
  const tex = { tTri: data(T), tAttr: data(A), tNode: data(nodes), tMat: data(mats), tLight: data(lampData(1)) };

  const maps = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, 1024, 1024, Math.max(1, scene.maps.length)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  scene.maps.forEach((c, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 1024, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, c)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.REPEAT);

  const prog = program(gl, TRACE({ portals: scene.portals.length, lights: scene.lights.length })), loc = {}, U = (name) => loc[name] ??= gl.getUniformLocation(prog, name);
  const sum = gl.createTexture(), fbo = gl.createFramebuffer(), env = gl.createTexture(); let size = [0, 0];
  const target = (w, h) => { if (size[0] === w && size[1] === h) return; size = [w, h]; gl.bindTexture(gl.TEXTURE_2D, sum); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0); };
  const rest = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

  return {
    info: { triangles: n, nodes: nodes.length / 8, depth, ms: Math.round(performance.now() - t0) },
    // Linear light, bottom row first, as Float32 RGBA.
    async render({ w, h, passes, eye, target: to, f, centre, bounces = 7, sun, panorama, envTurn = 0, envGain = 1, tint = [1, 1, 1], lamps = [0, 0, 0], cove = 1, clamp = 12, onPass }) {
      if (cove !== coveNow) { gl.deleteTexture(tex.tLight); tex.tLight = data(lampData(cove)); coveNow = cove; }
      target(w, h); gl.bindTexture(gl.TEXTURE_2D, env); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, panorama.w, panorama.h, 0, gl.RGBA, gl.FLOAT, panorama.data);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.useProgram(prog); let unit = 0; for (const [k, t] of Object.entries({ ...tex, tEnv: env })) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U(k), unit++); }
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps); gl.uniform1i(U("tMaps"), unit);
      const sub = (a, b) => a.map((x, i) => x - b[i]), unitV = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const fw = unitV(sub(to, eye)), right = unitV(cross(fw, [0, 1, 0])), up = cross(right, fw);
      gl.uniformMatrix3fv(U("uLook"), false, [...right, ...up, ...fw]); gl.uniform3fv(U("uEye"), eye); gl.uniform1f(U("uF"), f); gl.uniform2f(U("uCentre"), centre[0], h - centre[1]); gl.uniform2f(U("uSize"), w, h);
      gl.uniform4fv(U("uPortalO"), scene.portals.flatMap(p => [...p.o, 0])); gl.uniform3fv(U("uPortalU"), scene.portals.flatMap(p => p.u)); gl.uniform3fv(U("uPortalV"), scene.portals.flatMap(p => p.v));
      gl.uniform3fv(U("uTint"), tint); gl.uniform3fv(U("uSunDir"), sun.dir); gl.uniform3fv(U("uSunColour"), sun.colour); gl.uniform1f(U("uSunSpread"), sun.spread ?? .006); gl.uniform1f(U("uEnvTurn"), envTurn); gl.uniform1f(U("uEnvGain"), envGain); gl.uniform3fv(U("uLightGain"), lamps); gl.uniform1f(U("uClamp"), clamp); gl.uniform1i(U("uBounces"), bounces);
      // Tiles, so that no single draw holds up the graphics card.
      const TILE = 480, run = async (count, guide) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST); gl.uniform1i(U("uGuide"), guide ? 1 : 0);
        for (let i = 0; i < count; i++) {
          gl.uniform1ui(U("uPass"), i + 1);
          for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) { gl.scissor(x, y, TILE, TILE); gl.drawArrays(gl.TRIANGLES, 0, 3); }
          if (i % 4 === 3) { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); if (!guide) onPass?.(i + 1); await rest(); }
        }
        gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); const px = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px); for (let i = 0; i < px.length; i++) px[i] /= count; return px;
      };
      const guide = await run(Math.min(64, passes), true), light = await run(passes, false), out = smooth(gl, light, guide, w, h);
      const e = gl.getError(); if (e) throw new Error("WebGL " + e); return out;
    },
  };
}
