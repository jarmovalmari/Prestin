// Measure the sustained spectrum separately from the initial beater click.
// A tapered window limits leakage from a loud bass fundamental into snare bands.
const edges = [0, 120, 180, 300, 500, 800, 1400, 2300, 4000, 7000, Infinity];
const ids = ['kick', 'snare', 'hat'];
export function spectrum(samples, rate) {
  const size = 2 ** Math.ceil(Math.log2(samples.length));
  const real = new Float64Array(size), imag = new Float64Array(size);
  for (let i=0; i<samples.length; i++) {
    real[i] = samples[i] * Math.sin(Math.PI*i/samples.length) ** 2;
  }
  for (let i=1,j=0; i<size; i++) {
    let bit=size>>1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j ^= bit;
    if (i<j) [real[i],real[j]]=[real[j],real[i]];
  }
  for (let half=1; half<size; half*=2) {
    const c=Math.cos(Math.PI/half), s=-Math.sin(Math.PI/half);
    for (let base=0; base<size; base+=2*half) {
      let x=1,y=0;
      for(let i=base; i<base+half; i++) {
        const j=i+half, a=x*real[j]-y*imag[j], b=y*real[j]+x*imag[j];
        real[j]=real[i]-a; imag[j]=imag[i]-b;
        real[i]+=a; imag[i]+=b;
        const next=x*c-y*s; y=x*s+y*c; x=next;
      }
    }
  }
  const bands=Array(edges.length-1).fill(0);
  let total=0, band=0;
  for(let i=1; i<size/2; i++) {
    while(i*rate/size >= edges[band+1]) band++;
    const power=real[i]**2+imag[i]**2;
    bands[band]+=power; total+=power;
  }
  return total>1e-10 ? bands.map(v=>v/total) : null;
}
const valid = v => Array.isArray(v) && v.length===10 && v.every(x=>Number.isFinite(x)&&x>=0&&x<=1) &&
  Math.abs(v.reduce((a,b)=>a+b,0)-1)<.001;
const error = (a,b) => Math.sqrt(a.reduce((sum,v,i)=>sum+(Math.sqrt(v)-Math.sqrt(b[i]))**2,0));
export function trainSpectra(groups) {
  const model=[];
  for(const id of ids) {
    const hits=groups[id];
    if(hits?.length!==6 || !hits.every(valid)) return null;
    const center=hits[0].map((_,i)=>hits.reduce((sum,h)=>sum+h[i],0)/hits.length);
    model.push({center, radius:Math.max(.055,...hits.map(h=>error(h,center)*1.15))});
  }
  return model;
}
export function validSpectra(model) {
  return Array.isArray(model) && model.length===3 && model.every(m=>valid(m?.center) &&
    Number.isFinite(m.radius) && m.radius>=.055 && m.radius<=2);
}
export function matchSpectra(observed,model) {
  if(!valid(observed) || !validSpectra(model)) return null;
  const distances=model.map(m=>error(observed,m.center));
  const closest=distances.indexOf(Math.min(...distances));
  // Respect the range of isolated strikes before trying combinations.
  if(distances[closest]<=model[closest].radius) return [ids[closest]];
  const fits=[];
  for(let mask=1;mask<8;mask++) {
    const members=ids.map((_,i)=>i).filter(i=>mask & (1<<i));
    const weights=[0,0,0];
    // Nonnegative least squares on band powers, then compare spectral shape.
    const residual=observed.slice();
    for(let pass=0;pass<12;pass++) for(const i of members) {
      const col=model[i].center;
      let dot=0,norm=0;
      for(let j=0;j<10;j++){dot+=residual[j]*col[j];norm+=col[j]*col[j];}
      const change=Math.max(-weights[i],dot/norm);
      weights[i]+=change;
      for(let j=0;j<10;j++) residual[j]-=change*col[j];
    }
    const total=weights.reduce((a,b)=>a+b,0);
    if(!total || members.some(i=>weights[i]/total<.025))continue;
    const predicted=observed.map((v,j)=>Math.max(0,(v-residual[j])/total));
    fits.push({mask,members,d:error(observed,predicted)});
  }
  fits.sort((a,b)=>a.d-b.d);
  const best=fits[0];
  if(!best || best.members.length<2 || best.d>.18)return null;
  // Each proposed source must improve the fit over every explanation without it.
  for(const i of best.members) {
    const without=fits.find(f=>!(f.mask & (1<<i)));
    if(!without || without.d-best.d<.08 || best.d>without.d*.7)return null;
  }
  return best.members.map(i=>ids[i]);
}
