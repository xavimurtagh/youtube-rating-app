/**
 * What the room is painted with. Three passes: the room and what's out of the
 * window, the laptop's screen, then depth, grain and the camera. `lamp` runs
 * from 0 (sunset) to 1 (evening); `lit` is how much of the string of lights is on,
 * and how much that counts.
 */

export const QUAD_VS = `attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export const FLIP_VS = `attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`;

const NOISE = `
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}float h2(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`;

/** The rendered room, tinted to the wall colour, with a painted sky (and city, rain or snow) in the window. */
export const ROOM_FS = `precision highp float;
varying vec2 v;
uniform sampler2D base,off,glow,mask;
uniform float lamp,t,power,hor,view;
uniform vec2 sunp,lit;
uniform vec3 tint,wall,grade;
${NOISE}
float hill(float x,float s,float a,float b){return a+b*(n1(x*s)*.65+n1(x*s*2.7+9.)*.25+n1(x*s*7.+3.)*.1);}
float fb(vec2 q){return n2(q)*.52+n2(q*2.03+7.)*.26+n2(q*4.1+3.)*.14+n2(q*8.3+1.)*.08;}
vec3 heaven(vec2 a,vec2 s,float st){float e=max(0.,hor-a.y),nt=lamp,day=1.-nt;vec3 k=mix(vec3(1.,.76,.42),vec3(.99,.50,.36),smoothstep(0.,.13,e));k=mix(k,vec3(.80,.37,.47),smoothstep(.09,.27,e));k=mix(k,vec3(.33,.25,.50),smoothstep(.22,.56,e));
 vec3 n=mix(vec3(.55,.27,.38),vec3(.17,.13,.34),smoothstep(0.,.15,e));n=mix(n,vec3(.035,.04,.14),smoothstep(.1,.5,e));k=mix(k,n,nt);
 float d=length(a-s);k+=vec3(1.,.60,.22)*exp(-d*5.5)*.6*day;
 vec2 cp=vec2(a.x*1.5+t*.006,e*8.);float c=fb(cp*1.4+vec2(fb(cp+3.)*1.3,0.));float m=smoothstep(.47,.70,c)*smoothstep(.015,.10,e);float li=clamp(exp(-d*2.2)*1.35+.22-(c-.5)*1.5,0.,1.);
 vec3 cl=mix(vec3(.46,.24,.43),vec3(1.,.63,.42),li);cl=mix(cl,vec3(.11,.09,.22),nt);k=mix(k,cl,m*.82);k+=vec3(1.,.72,.42)*smoothstep(.43,.50,c)*(1.-smoothstep(.50,.60,c))*exp(-d*2.6)*.55*day*smoothstep(.015,.1,e);
 k=mix(k,vec3(1.,.95,.78),smoothstep(.058,.054,d)*(1.-m*.45));
 if(st>.5&&nt>.05)for(int i=0;i<2;i++){float z=80.+float(i)*60.;vec2 g=a*z,id=floor(g),f=fract(g)-.5;float r=h2(id+float(i)*17.);vec2 o=(vec2(h2(id+3.),h2(id+5.))-.5)*.6;k+=step(.955,r)*(.6+.4*sin(t*(1.+r*3.)+r*60.))*smoothstep(.2,.0,length(f-o))*vec3(1.,.95,.86)*nt*(1.-m)*smoothstep(.06,.26,e);}
 return k;}
vec3 outside(vec2 q){vec2 a=q*vec2(1.78,1.),s=sunp*vec2(1.78,1.);float nt=lamp;vec3 k;
 if(view>1.5&&view<2.5){float e=clamp((hor-a.y)/.45,0.,1.);k=mix(vec3(.72,.70,.72),vec3(.42,.47,.57),e+.25*(fb(a*vec2(2.5,5.)+t*.02)-.5));k=mix(k,k*vec3(.20,.22,.36),nt);}
 else k=heaven(a,s,1.);
 if(view>2.5)k=mix(k,mix(vec3(.93,.83,.88),vec3(.20,.21,.40),nt),.42);
 if(view>.5&&view<1.5){for(int i=0;i<3;i++){float f=float(i),X=a.x*(13.-f*3.2)+f*5.3;float id=floor(X),fx=fract(X),h=h1(id+f*31.);float top=hor+.05+f*.035-(.07+.23*h*h)*(1.-f*.12);float dome=step(.72,h1(id*3.1+f));top-=dome*.02*(1.-abs(fx-.5)*2.);
   if(a.y>top){vec3 bc=mix(mix(vec3(.72,.40,.42),vec3(.26,.14,.26),f/2.),mix(vec3(.13,.11,.25),vec3(.045,.04,.11),f/2.),nt);bc+=vec3(1.,.55,.25)*exp(-length(a-s)*4.)*.25*(1.-nt)*(1.-f*.3);vec2 g=vec2(fx*(4.+floor(h*3.)),(a.y-top)*(62.-f*12.));vec2 wi=floor(g),wf=fract(g);float on=step(.62-.42*nt,h2(wi+id*7.+f*3.))*step(.24,wf.x)*step(wf.x,.76)*step(.25,wf.y)*step(wf.y,.78)*step(.5,wi.y);k=mix(bc,mix(vec3(1.,.72,.38),vec3(1.,.86,.62),h2(wi+id)),on*(.35+.6*nt));}}}
 else for(int i=0;i<4;i++){float f=float(i),X=a.x+f*7.7;float top=hor+.012+f*.034-hill(X,2.2+f*1.1,0.,.115-.022*f);float tr=0.;if(f>1.5){float cx=X*(f>2.5?16.:26.),id=floor(cx),fr=abs(fract(cx)-.5)*2.;tr=(.010+.045*h1(id+f*3.))*step(.42,h1(id*1.7+f))*(1.-fr*fr);}top-=tr;
   if(a.y>top){vec3 bc;if(view<.5)bc=mix(vec3(.93,.50,.42),vec3(.20,.12,.22),f/3.);else if(view<2.5)bc=mix(vec3(.58,.60,.64),vec3(.22,.28,.30),f/3.);else bc=mix(vec3(.90,.76,.82),vec3(.80,.80,.93),f/3.);
    bc=mix(bc,mix(vec3(.22,.16,.33),vec3(.05,.045,.12),f/3.)*(view>2.5?2.1:1.),nt);if(view<.5||view>2.5)bc+=vec3(1.,.58,.25)*exp(-length(a-s)*3.6)*.34*(1.-nt)*(1.-f*.25);bc=mix(bc,k,.30*(1.-f/3.)*smoothstep(.10,.0,a.y-top));
    vec2 g=vec2(X*70.,a.y*46.),wi=floor(g),wf=fract(g);float on=step(.955,h2(wi+f*9.))*step(top+.02,a.y)*step(.5,f)*step(f,2.5)*step(.3,wf.x)*step(wf.x,.7)*step(.3,wf.y)*step(wf.y,.7);k=mix(bc,vec3(1.,.78,.42),on*nt);}}
 if(view>1.5&&view<2.5){float r=n2(vec2(a.x*150.+a.y*9.,a.y*5.-t*9.));k+=smoothstep(.80,.97,r)*.13;for(int i=0;i<2;i++){float z=i==0?22.:38.;vec2 g=a*z;float cr=h1(floor(g.x)+float(i)*9.);g.y-=t*(.05+cr*.5)*step(.55,cr)*2.;vec2 id=floor(g),f=fract(g)-.5;float r2=h2(id+float(i)*5.);vec2 o=f-(vec2(h2(id+3.),h2(id+5.))-.5)*.5;float rr=.10+.16*r2;float dd=length(o*vec2(1.,.82));if(r2>.42){float in_=smoothstep(rr,rr-.05,dd);k=mix(k,mix(k*1.35+.06,k*.7,smoothstep(-rr,rr,-o.y)),in_*.85);k+=in_*smoothstep(.05,.0,length(o+vec2(rr*.35,rr*.4)))*.5;}}}
 if(view>2.5)for(int i=0;i<4;i++){float z=11.+float(i)*9.;vec2 g=a*z+vec2(sin(t*.5+a.y*5.+float(i))*.5,-t*(1.3-float(i)*.2));vec2 id=floor(g),f=fract(g)-.5;vec2 o=f-(vec2(h2(id+1.),h2(id+2.))-.5)*.7;k=mix(k,mix(vec3(1.),vec3(.72,.76,.95),nt),smoothstep(.13,.03,length(o))*step(.35,h2(id))*.9);}
 return k;}
/* The string of lights round the window: where this pixel is along it (0 to 1, clockwise from the bottom left), and how near. */
vec2 garland(vec2 q){vec2 d=(q-vec2(.564,.36))*vec2(1.7778,1.);float a=atan(-d.x,d.y);a=a<0.?a+6.28319:a;float r=length(d),x=(a-.88)/4.52;return vec2(x,smoothstep(.36,.405,r)*smoothstep(.66,.44,r)*smoothstep(-.03,-.005,x)*smoothstep(1.03,1.005,x));}
void main(){
 vec2 s=garland(v);float on=smoothstep(lit.x+.015,lit.x-.015,s.x),by=s.y*lit.y;
 vec4 b=mix(texture2D(base,v),texture2D(off,v),max(lamp,on*by));
 b.rgb=b.rgb*(1.-.62*by*(1.-on)*lamp)+vec3(.24,.14,.05)*on*by*b.a;
 float mk=texture2D(mask,v).r;
 vec3 k=b.rgb*grade*mix(vec3(1.),wall,smoothstep(.2,.9,mk));
 if(b.a<.995)k+=outside(v)*(1.-b.a);
 vec3 gg=pow(texture2D(glow,v).rgb,vec3(2.2));
 k=pow(pow(max(k,0.),vec3(2.2))+gg*tint*power*mix(vec3(1.),wall,mk),vec3(1./2.2));
 gl_FragColor=vec4(k,1.);
}`;

export const SCREEN_VS = `attribute vec2 p;attribute vec2 u;varying vec2 s;varying vec2 v;void main(){s=u;v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** The laptop's screen: a title card until the picture arrives over it, with the room's reflection. */
export const SCREEN_FS = `precision highp float;
varying vec2 s;varying vec2 v;
uniform sampler2D film,base;
uniform float stat,power;
void main(){
 vec3 k=mix(texture2D(film,clamp(vec2(s.x,1.-s.y),0.,1.)).rgb,vec3(.05,.045,.05),stat)*1.06*power;
 vec3 b=pow(texture2D(base,v).rgb,vec3(2.2));
 gl_FragColor=vec4(pow(pow(k,vec3(2.2))*1.12+b*.45,vec3(1./2.2)),1.);
}`;

/** One cut-out thing on the desk. */
export const SPRITE_VS = `attribute vec2 p;uniform vec4 b;uniform float lift;varying vec2 u;void main(){u=p;vec2 q=b.xy+p*b.zw+vec2(0.,lift);gl_Position=vec4(q*2.-1.,0.,1.);}`;
export const SPRITE_FS = `precision highp float;varying vec2 u;uniform sampler2D s;uniform float al;uniform vec3 mul;void main(){vec4 k=texture2D(s,u);k.rgb*=mul;gl_FragColor=k*al;}`;

/** Depth when you move, a little grain, and the camera's slow push in. */
export const CAMERA_FS = `precision highp float;
varying vec2 v;
uniform sampler2D fbo,depth;
uniform vec4 fit;
uniform vec2 par,zc,px;
uniform float zoom,t;
${NOISE}
void main(){
 vec2 q=fit.xy+v*fit.zw;q=zc+(q-zc)/zoom;
 vec2 u=q;for(int i=0;i<4;i++)u=q+par*(texture2D(depth,clamp(u,.002,.998)).r-.45);
 vec3 k=texture2D(fbo,clamp(u,.001,.999)).rgb;
 vec2 c=v-.5;k*=1.-.22*dot(c,c)*1.6;k+=(h2(v*px+fract(t)*91.)-.5)*.022;
 gl_FragColor=vec4(k,1.);
}`;
