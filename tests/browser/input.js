// LOCAL TEST FIXTURE ONLY. Served only by npm run dev; never deployed in docs/.
// Substitute a generated MediaStream for the hardware permission boundary.
window.fixture = {mode:'synthetic',tracks:[],contexts:[],constraints:[]};
navigator.mediaDevices.getUserMedia = async (constraints) => {
  const fixture = window.fixture;
  fixture.constraints.push(constraints);
  if (fixture.mode === 'denied') throw new DOMException('Test denial', 'NotAllowedError');
  if (fixture.mode === 'pending') await new Promise(resolve => { fixture.grant = resolve; });
  const context = new AudioContext(); fixture.contexts.push(context); await context.resume();
  const destination = context.createMediaStreamDestination();
  const data = context.createBuffer(1, context.sampleRate * 6, context.sampleRate);
  const samples = data.getChannelData(0);
  for (let hit = 0; hit < 10; hit++) {
    const start = Math.round((.25 + .5 * hit) * context.sampleRate);
    for (let i=0; i<Math.round(.1*context.sampleRate); i++) {
      const t=i/context.sampleRate;
      samples[start+i] = .6 * Math.exp(-t/.015) * Math.cos(2*Math.PI*180*t);
    }
  }
  const source=context.createBufferSource(); source.buffer=data; source.loop=true;
  source.connect(destination); source.start();
  const tracks=destination.stream.getTracks(); fixture.tracks.push(...tracks);
  for (const track of tracks) {
    const original=track.stop.bind(track);
    track.stop=()=>{ original(); source.stop(); void context.close(); };
  }
  return destination.stream;
};
