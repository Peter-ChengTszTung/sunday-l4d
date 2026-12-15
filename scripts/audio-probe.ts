// Development-only tap of the game's final stereo output. No microphone,
// system audio or resampling. A parallel silent sink keeps the transport
// independent of compositor stalls. The game keeps its normal output.
import type { CdpPage } from './cdp';
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const worklet = `
class Transfer extends AudioWorkletProcessor {
 constructor(){
   super();
   this.alive=true;
   this.first=currentFrame;
   this.next=-1;
   this.shifts=[];
   this.unconnected=0;
   this.position=-1;
   this.checked=0;
   this.gaps=[];
   this.init();
   this.port.onmessage=()=>{this.send();this.alive=false;this.port.postMessage({done:true,shifts:this.shifts,unconnected:this.unconnected,checked:this.checked,gaps:this.gaps})};
 }
 init(){
   this.data=new Float32Array(16384);
   this.at=0;
 }
 send(){
   if(this.at)this.port.postMessage({first:this.first,n:this.at,music:this.data.buffer},[this.data.buffer]);
   this.init();
 }
 process(input,output){
   if(!this.alive)return false;
   const stereo=input[0],l=stereo?.[0],r=stereo?.[1]||l;
   // An unconnected quantum in Web Audio is explicit silence. The
   // context clock must still advance by the output render size.
   const n=output[0][0].length;
   if(this.next!==-1 && currentFrame!==this.next)this.shifts.push([this.next,currentFrame]);
   this.next=currentFrame+n;
   if(!l)this.unconnected+=n;
   // The side channel is a repeating normalised 16-bit counter. Audio
   // samples and this signal traverse the same rendering quanta. No
   // reference signal is mixed into either the WAV or device output.
   const counter=input[1]?.[0];
   if(!counter&&this.position!==-1)this.gaps.push([this.checked,this.position,-1]);
   if(counter){
     for(let i=0;i<n;i++){
       const v=Math.round(counter[i]*65536);
       if(!v&&this.position===-1)continue;
       if(this.position!==-1&&v!==this.position&&this.gaps.length<12)this.gaps.push([this.checked,this.position,v]);
       this.position=v===65536?1:v+1;
       this.checked++;
     }
   }
   for(let i=0;i<n;i++){
     if(!this.at)this.first=currentFrame+i;
     this.data[this.at++]=l?l[i]:0;this.data[this.at++]=r?r[i]:0;
     if(this.at===this.data.length)this.send();
   }
   return true;
 }
}
registerProcessor("pr-transfer",Transfer);
`;
export async function listenAtOutput(page: CdpPage) {
  await page.eval(`(async()=>{
   const s=__game.sound,c=s.ctx;
   const source=s.outputNode??s.lim;
   if(!source||c?.state!=='running')throw Error('No running game mix');
   const url=URL.createObjectURL(new Blob([${JSON.stringify(worklet)}],{type:'text/javascript'}));
   try {await c.audioWorklet.addModule(url)} finally {URL.revokeObjectURL(url)}
   const tap=new AudioWorkletNode(c,'pr-transfer',{numberOfInputs:2,numberOfOutputs:1,channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]});
   const rows=[],marks=[],observations=[];
   let done,monitor;
   const closing=new Promise(ok=>done=ok);
   tap.port.onmessage=e=>{
     if(e.data.done){monitor=e.data;done()}
     else rows.push(e.data);
   };
   const stats=setInterval(()=>{observations.push([c.currentTime,s.voices,s.lim?.reduction||0,s.trips,s.nonFinite,s.rebuilds]);},48);
   tap.connect(c.destination);
   source.connect(tap);
   const ref=c.createBufferSource();
   const loop=c.createBuffer(1,65536,c.sampleRate);
   const index=loop.getChannelData(0);
   for(let i=0;i<index.length;i++)index[i]=(i+1)/index.length;
   ref.loop=true;ref.buffer=loop;
   ref.connect(tap,0,1);
   ref.start();
   const start=c.currentTime;
   window.rec={
     start,marks,
     mark:(id)=>marks.push([id,c.currentTime]),
     stop:async()=>{
       tap.port.postMessage('end');
       await Promise.race([closing,new Promise((_,err)=>setTimeout(()=>err(Error('No data from mix')),3400))]);
       clearInterval(stats);
       ref.stop();ref.disconnect();
       source.disconnect(tap);tap.disconnect();tap.port.close();
       const zero=rows[0].first;
       return {sampleRate:c.sampleRate,start,first:zero,monitor,stamps:rows.map(r=>[r.first-zero,r.n/2]),marks:marks.map(([id,t])=>[id,t-zero/c.sampleRate]),observations};
     },
     take:(begin,end)=>{
       let encoded='';
       for(let i=begin;i<end;i++){
         const {music,n}=rows[i],data=new Uint8Array(music,0,n*4);
         for(let j=0;j<data.length;j+=16384)
           encoded+=String.fromCharCode(...data.subarray(j,j+16384));
       }
       return btoa(encoded);
     }
   };
  })()`);
}

export function pcmWave(pcm: Buffer, rate: number, channels = 2) {
  const header = Buffer.alloc(44);
  header.write('RIFF');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(3, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * channels * 4, 28);
  header.writeUInt16LE(channels * 4, 32);
  header.writeUInt16LE(32, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
export function loudness(file: string) {
  const args = [
    '-hide_banner',
    '-nostats',
    '-nostdin',
    '-v',
    'info',
    '-i',
    file,
    '-af',
    'ebur128=peak=true:framelog=verbose',
    '-f',
    'null',
    '-',
  ];
  const { stderr } = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  const data = stderr?.split('Summary:').pop();
  return data
    ? {
        integrated: Number(data.match(/I:\s+([-.0-9]+)/)?.[1]),
        range: Number(data.match(/LRA:\s+([-.0-9]+)/)?.[1]),
        truePeak: Number(data.match(/Peak:\s+([-.0-9]+)/)?.[1]),
      }
    : undefined;
}
export async function saveOutput(page: CdpPage, stem: string) {
  const meta = await page.eval<{
    sampleRate: number;
    first: number;
    monitor: { shifts: [number, number][]; unconnected: number; checked: number; gaps: number[][] };
    stamps: [number, number][];
    marks: [string, number][];
    observations: number[][];
  }>('rec.stop()');
  const { sampleRate, stamps, marks, observations } = meta;
  const chunks = [];
  let clockError = 0,
    frame = 0;
  const batch = 24;
  for (let i = 0; i < stamps.length; i += batch) {
    chunks.push(
      Buffer.from(
        await page.eval<string>(`rec.take(${i},${Math.min(stamps.length, i + batch)})`),
        'base64',
      ),
    );
  }
  const bytes = Buffer.concat(chunks);
  for (const [f, n] of stamps) {
    clockError += Math.abs(f - frame);
    frame = f + n;
  }
  const { checked, gaps, shifts } = meta.monitor;
  const rendered = bytes.length / 8;
  const missing = Math.abs(rendered - frame);
  const maxClockDriftMs = shifts.reduce(
    (m, [a, b]) => Math.max(m, (Math.abs(a - b) * 1000) / sampleRate),
    0,
  );
  // A worklet currentFrame read can be stale across adjacent quanta. Preserve
  // those reports. Refuse to classify any loss of samples as timestamp
  // drift, including a dropped block cancelled by a repeated one.
  if (
    missing ||
    checked < rendered - sampleRate * 0.05 ||
    gaps.length ||
    meta.monitor.unconnected > 128
  )
    throw Error(
      'Capture discontinuity ' +
        JSON.stringify({ missing, frame, bytes: bytes.length, monitor: meta.monitor }),
    );
  const wav = pcmWave(bytes, sampleRate);
  writeFileSync(stem + '.wav', wav);
  const mix = loudness(stem + '.wav');
  const samples = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  const db = (x: number) => Math.max(-120, 20 * Math.log10(Math.max(1e-6, x)));
  function section(begin: number, end: number) {
    let l = 0,
      r = 0,
      peak = 0,
      lr = 0,
      n = 0,
      clips = 0;
    for (
      let i = Math.max(0, Math.round(begin * sampleRate) * 2);
      i < Math.min(samples.length, Math.round(end * sampleRate) * 2);
      i += 2
    ) {
      const a = samples[i],
        b = samples[i + 1];
      if (!Number.isFinite(a + b)) throw Error('Nonfinite digital sample');
      l += a * a;
      r += b * b;
      lr += a * b;
      n++;
      peak = Math.max(peak, Math.abs(a), Math.abs(b));
      if (Math.max(Math.abs(a), Math.abs(b)) >= 1) clips++;
    }
    return {
      L: db(Math.sqrt(l / (n || 1))),
      R: db(Math.sqrt(r / (n || 1))),
      peak: db(peak),
      clips,
      correlation: lr / (Math.sqrt(l * r) || 1),
    };
  }
  const duration = frame / sampleRate;
  const summary = {
    duration,
    sampleRate,
    missing,
    clockError,
    maxClockDriftMs,
    checked,
    ...mix,
    ...section(0, duration),
    maxVoices: Math.max(...observations.map((s) => s[1])),
    limiter: Math.min(...observations.map((s) => s[2])),
    health: observations.at(-1)?.slice(3),
  };
  const takes = marks.map(([name, t], i) => ({
    name,
    t,
    ...section(t, marks[i + 1]?.[1] ?? duration),
  }));
  writeFileSync(stem + '.json', JSON.stringify({ summary, takes, ...meta }, null, 2) + '\n');
  console.log(summary);
  return { summary, takes, first: meta.first };
}
