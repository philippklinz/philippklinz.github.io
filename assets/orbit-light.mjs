// Mean top-of-atmosphere irradiance, normal incidence (W/m²). The Sun flight
// observes an emitter through a solar filter; it has no reflecting planet.
export const solarIrradiance = au => 1361/(au*au);
const cameraReference = solarIrradiance(5.20);
export const relativeSun = au => solarIrradiance(au)/cameraReference;

export const lightingGLSL=`
uniform float solarFlux, cinematicView; // flux relative to the fixed camera reference

// All reflecting materials use this one exposure and display shoulder. The
// tiny residual preserves some detail below one display code in deep shadow.
vec3 displayLight(vec3 radiance){
  float peak=max(radiance.r,max(radiance.g,radiance.b));
  float x=peak;
  // Log shoulder retains terrain contrast across the inner planets' much
  // larger daylight range. Use x directly in the toe to avoid cancellation.
  float shoulder=x<.001?x:log(1.+x);
  vec3 chroma=pow(clamp(radiance/max(peak,1.e-10),0.,1.),vec3(.45455));
  return chroma*pow(shoulder/(1.+shoulder),.45455);
}
// Input is the original, display-referred art direction, not solar radiance.
// Lift low mids by at most ~5 display codes. A common RGB multiplier keeps
// hues intact; roll the brightest material highlights gently into white.
vec3 cinematicColour(vec3 colour){
  colour=max(colour,vec3(0.));
  float p=max(colour.r,max(colour.g,colour.b));
  float lift=.09*smoothstep(.008,.08,p)*(1.-smoothstep(.10,.60,p));
  float excess=max(0.,p-.82);
  float outPeak=min(p,.82)+excess/(1.+excess/.18);
  return colour*((1.+lift)*outPeak/max(1.e-10,p));
}
vec3 reflected(vec3 material,vec3 incident){
  return displayLight(max(material,vec3(0.))*(vec3(.000035)+solarFlux*max(incident,vec3(0.))));
}
vec3 reflected(vec3 material,float incident){return reflected(material,vec3(incident));}

// Approximate diffuse twilight only near a local atmospheric terminator.
// Airless ground receives direct light or an explicit reflected source.
float duskLight(float mu){return .045*smoothstep(-.075,.12,mu);}

// Work in the oblate body's unit sphere to locate the actual horizon point.
float tangentSun(vec3 eyePos,vec3 ray,vec3 sunDir,float axisRatio){
  vec3 scale=vec3(1.,1./axisRatio,1.),o=eyePos*scale,axis=normalize(o),d=ray*scale;
  vec3 radial=d-axis*dot(d,axis);
  float k=1./length(o);
  vec3 limb=k*axis+sqrt(max(0.,1.-k*k))*radial/max(length(radial),.000001);
  return dot(normalize(limb*scale),sunDir);
}
`;
