// Columns: scene +X (east), +Y (pole), +Z (reference meridian), expressed in
// ICRF. A star is at infinity: attitude changes the view; eye position doesn't.
// IAU/NAIF pck00011 constant pole and W terms at J2000. Jovian W is the
// meridian chosen for the Horizons flight. These are fixed shot frames, not
// prime meridians advancing with the textures or ephemerides for today.
const orientations={
  sun:[286.13,63.87,84.176],mercury:[281.0103,61.4155,329.5988],
  venus:[272.76,67.16,160.20],mars:[317.269202,54.432516,176.049863],
  jupiter:[268.056595,64.495303,-137.362600],saturn:[40.589,83.537,38.90],
  uranus:[257.311,-15.175,203.81],neptune:[299.36,43.46,249.978]
};
const frames=Object.fromEntries(Object.entries(orientations).map(([id,coords])=>{
  const [a,d,w]=coords.map(n=>n*Math.PI/180),ca=Math.cos(a),sa=Math.sin(a),cd=Math.cos(d),sd=Math.sin(d);
  const pole=[cd*ca,cd*sa,sd],node=[-sa,ca,0],east=[-sd*ca,-sd*sa,cd];
  const C=Math.cos(w),S=Math.sin(w);
  return [id,[...east.map((v,i)=>C*v-S*node[i]),...pole,...node.map((v,i)=>C*v+S*east[i])]];
}));
export function icrfBasis(id){return frames[id];}
export function icrfToScene(id,v){
  const b=frames[id];return [0,3,6].map(i=>b[i]*v[0]+b[i+1]*v[1]+b[i+2]*v[2]);
}
