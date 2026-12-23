// The sky as one GLSL function of direction: used for the background, for the
// light it sheds (read back and sampled) and for reflections.
export const SKY = /* glsl */`
uniform vec3 uZenith, uMid, uHorizon, uGlow, uHalo, uBelt, uCloudLit, uCloudShade, uGround, uSunDir;
uniform float uGlowPow, uCloud, uCloudScale, uStars, uSeed, uLowCloud;
float calm=1.;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(.8,.6,-.6,.8); for(int i=0;i<7;i++){ s+=a*vn(p); p=m*p*2.03+17.1; a*=.5; } return s; }
float lowNoise(vec2 p){ return fbm(p+fbm(p*.6)*1.4); }
float cloudAt(vec2 p){ vec2 w=vec2(fbm(p*.7+uSeed),fbm(p*.7+uSeed+9.2)); float n=fbm(p*vec2(1.,1.35)+1.6*w+uSeed*3.); return n; }
vec3 skyColour(vec3 d, bool detail){
  float h=max(d.y,0.);
  vec3 c=mix(uHorizon,uMid,smoothstep(0.,.24,h)); c=mix(c,uZenith,smoothstep(.14,.8,h));
  vec2 dh=normalize(d.xz+1e-5), sh=normalize(uSunDir.xz+1e-5);
  float toward=clamp(.5+.5*dot(dh,sh),1e-5,1.-1e-5); // never 0 or 1: pow() of a negative rounding error is NaN
  // Glow along the horizon under the sun, halo round it, the pink belt opposite.
  c+=uGlow*pow(toward,uGlowPow)*exp(-h*7.);
  float s=max(dot(d,uSunDir),0.); c+=uHalo*(pow(s,12.)*.5+pow(s,180.)*1.2);
  c+=uBelt*pow(1.-toward,1.5)*exp(-pow((h-.13)/.11,2.));
  if(detail){
    if(uStars>0. && d.y>0.){ vec3 q=d*170.; vec3 id=floor(q); float r=h21(id.xy+id.z*7.13); vec3 f=fract(q)-.5; float st=smoothstep(.985,1.,r)*smoothstep(.32,.0,length(f+vec3(h21(id.yz)-.5,h21(id.xz)-.5,0.)*.5)); c+=uStars*st*(.35+1.6*pow(h21(id.zx+3.),4.))*smoothstep(.02,.3,d.y)*vec3(.85,.92,1.1); }
    if(uCloud>0. && d.y>.004){
      vec2 p=d.xz/(d.y+.10)*uCloudScale; float n=cloudAt(p); float cov=1.-uCloud;
      float a=smoothstep(cov-.02,cov+.22,n); vec2 toSun=normalize(uSunDir.xz+1e-5)*.16; float n2=cloudAt(p+toSun); float lit=clamp(.55+2.6*(n-n2)+ .25*(1.-a),0.,1.);
      vec3 cl=mix(uCloudShade,uCloudLit,lit); cl+=uHalo*.35*pow(s,6.);
      float fade=smoothstep(.015,.16,d.y)*mix(1.,.35,smoothstep(.55,.9,d.y)); c=mix(c,cl,a*.92*fade*calm);
    }
    if(uLowCloud>0. && d.y>0.){ // long thin banks near the horizon
      float az=atan(d.z,d.x), n=lowNoise(vec2(az*3.2+uSeed,d.y*26.));
      // Where the angle jumps from pi to -pi the two ends are blended, or the clouds would break off there.
      float seam=smoothstep(2.4,3.14159265,az); if(seam>0.) n=mix(n,lowNoise(vec2((az-6.2831853)*3.2+uSeed,d.y*26.)),seam);
      float a=smoothstep(.52,.78,n)*exp(-pow((d.y-.17)/.10,2.))*uLowCloud; float lit=pow(toward,2.);
      c=mix(c,mix(uCloudShade,uCloudLit,.25+.75*lit),a*.8*mix(.5,1.,calm));
    }
  }
  return c;
}
vec3 skyAll(vec3 d, bool detail){ return d.y<0. ? mix(uHorizon*.5+uGlow*.2,uGround,smoothstep(0.,.06,-d.y)) : skyColour(d,detail); }
`;
