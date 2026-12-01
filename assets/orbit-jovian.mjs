// Geometric Jupiter-centred ICRF states at 2026-02-20 12:24 TDB, km and km/s.
// One Horizons epoch for the eight regular satellites. Sources and axes: NOTICE.md.
export const jupiterGravity={radius:71492,gm:126686534};
export const jovianSatellites=[
  // Name, Horizons ID, mean radius (km), GM (km³/s²), illustrative reflectance, state.
  ['Metis',516,21.50,.00250,[.10,.086,.073],[-127837.844439,-5650.375211,-4752.016081,1.7392720505,-28.4494556344,-13.5391546885]],
  ['Adrastea',515,8.20,.00014,[.10,.090,.079],[-110303.752365,-59516.745642,-30158.124799,16.2709592021,-24.4086512956,-11.3785174086]],
  ['Amalthea',505,83.50,.16456,[.16,.058,.031],[177439.183940,-31939.428871,-13234.257984,5.0915123977,23.5551470000,11.1683690701]],
  ['Thebe',514,49.30,.03015,[.10,.067,.048],[217908.814212,-20043.781081,-9999.124872,2.7695139994,21.6175783591,10.5861210579]],
  ['Io',501,1821.49,5959.91547,[.86,.68,.32],[-414343.870606,64883.172114,24454.703588,-2.8417130086,-15.4823866759,-7.4278936842]],
  ['Europa',502,1560.80,3202.71210,[.85,.78,.64],[664462.524773,-18461.322349,6660.846799,.2705730754,12.5457210978,5.9126077043]],
  ['Ganymede',503,2631.20,9887.83275,[.47,.40,.34],[1067591.058761,46404.984190,39425.156681,-.5891143097,9.8086671738,4.6957058680]],
  ['Callisto',504,2410.30,7179.28340,[.24,.19,.16],[-307354.248945,1681714.437596,787931.715936,-8.1043565741,-1.1125326387,-.6449735020]]
].map(([name,id,radius,gm,tint,state])=>({name,id,radius,gm,tint,state}));

const rad=Math.PI/180,ra=268.056595*rad,dec=64.495303*rad;
// +Y is the north pole. A single longitude offset aligns the entire system
// with the site's composed spacecraft and dawn. No per-moon phase offsets.
const angle=137.362600*rad,C=Math.cos(angle),S=Math.sin(angle);
function toScene(x,y,z){
  const xy=x*Math.cos(ra)+y*Math.sin(ra),node=y*Math.cos(ra)-x*Math.sin(ra);
  const along=z*Math.cos(dec)-xy*Math.sin(dec),north=z*Math.sin(dec)+xy*Math.cos(dec);
  return [C*along+S*node,north,C*node-S*along];
}
const epoch=Float64Array.from(jovianSatellites.flatMap(({state:s})=>[...toScene(...s.slice(0,3)),...toScene(...s.slice(3))]));
const {radius:R,gm:GM}=jupiterGravity;
const J2=.014696572,J4=-.000586609,J6=.000034198;
function derivative(s,out){
  let ox=0,oy=0,oz=0;
  for(let i=0;i<s.length;i+=6){
    const x=s[i],y=s[i+1],z=s[i+2],r2=x*x+y*y+z*z,r=Math.sqrt(r2),inv=1/(r2*r);
    // At ring-moon distances the equatorial bulge measurably changes the period.
    const u=y/r,u2=u*u,q=R*R/r2,j2=J2*q,j4=J4*q*q,j6=J6*q*q*q;
    const p2=(3*u2-1)/2,p4=((35*u2-30)*u2+3)/8,p6=(((231*u2-315)*u2+105)*u2-5)/16;
    const slope=j2*3*u+j4*(35*u2-15)*u/2+j6*((693*u2-630)*u2+105)*u/8;
    const g=-GM*inv,radial=g*(1-(3*j2*p2+5*j4*p4+7*j6*p6+u*slope));
    out[i]=s[i+3];out[i+1]=s[i+4];out[i+2]=s[i+5];
    out[i+3]=radial*x;out[i+4]=radial*y+g*r*slope;out[i+5]=radial*z;
    const mass=jovianSatellites[i/6].gm*inv;ox+=mass*x;oy+=mass*y;oz+=mass*z;
  }
  // Mutual attractions, subtracting Jupiter's own acceleration because our
  // origin follows its centre, not the Jovian system barycentre.
  for(let i=0;i<s.length;i+=6){
    out[i+3]-=ox;out[i+4]-=oy;out[i+5]-=oz;
    for(let j=i+6;j<s.length;j+=6){
      const x=s[j]-s[i],y=s[j+1]-s[i+1],z=s[j+2]-s[i+2],r2=x*x+y*y+z*z,inv=1/(r2*Math.sqrt(r2));
      const a=jovianSatellites[j/6].gm*inv,b=jovianSatellites[i/6].gm*inv;
      out[i+3]+=a*x;out[i+4]+=a*y;out[i+5]+=a*z;
      out[j+3]-=b*x;out[j+4]-=b*y;out[j+5]-=b*z;
    }
  }
}
// Fixed physical steps, independent of display cadence and playback speed.
// Cache only the enclosing interval; seeking back restarts from the same epoch.
const step=120,scratch=()=>new Float64Array(epoch.length);
const k1=scratch(),k2=scratch(),k3=scratch(),k4=scratch(),work=scratch();
function advance(s,h,dest){
  derivative(s,k1);
  for(let i=0;i<s.length;i++)work[i]=s[i]+h*.5*k1[i];
  derivative(work,k2);
  for(let i=0;i<s.length;i++)work[i]=s[i]+h*.5*k2[i];
  derivative(work,k3);
  for(let i=0;i<s.length;i++)work[i]=s[i]+h*k3[i];
  derivative(work,k4);
  for(let i=0;i<s.length;i++)dest[i]=s[i]+(h/6)*(k1[i]+2*k2[i]+2*k3[i]+k4[i]);
}
let lo=epoch.slice(),hi=scratch(),interval=-1;
export function jovianPositions(seconds){
  const target=Math.floor(seconds/step);
  if(interval<0 || target<interval){
    lo.set(epoch);interval=0;
    while(interval>target){advance(lo,-step,hi);[lo,hi]=[hi,lo];interval--;}
    advance(lo,step,hi);
  }
  while(interval<target){[lo,hi]=[hi,lo];advance(lo,step,hi);interval++;}
  const u=seconds/step-target,v=1-u,a=v*v*(1+2*u),b=u*u*(3-2*u),c=step*u*v*v,d=-step*u*u*v;
  return jovianSatellites.map(({radius},i)=>{
    const k=6*i,at=j=>(a*lo[k+j]+b*hi[k+j]+c*lo[k+j+3]+d*hi[k+j+3])/R;
    return [at(0),at(1),at(2),radius/R];
  });
}
