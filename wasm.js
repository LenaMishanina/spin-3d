// SPIN 6.5.3 with a preprocessed model. Each seed gets its own WASM memory.
let compiled;
export async function simulate(seed, bytes) {
  compiled ??= bytes ? WebAssembly.compile(bytes) :
    fetch(new URL('./spin.wasm', import.meta.url)).then(r => {
      if (!r.ok) throw Error('Не удалось загрузить SPIN');
      return r.arrayBuffer();
    }).then(b => WebAssembly.compile(b));
  let output='', memory;
  const decoder=new TextDecoder();
  const wasi={
    fd_write(fd, ptr, n, written) {
      const v=new DataView(memory.buffer);
      let total=0;
      for(let i=0;i<n;i++,ptr+=8){
        const len=v.getUint32(ptr+4,true);
        output+=decoder.decode(new Uint8Array(memory.buffer,v.getUint32(ptr,true),len));
        total+=len;
      }
      v.setUint32(written,total,true);
      return 0;
    },
    clock_time_get(id,prec,p) {
      new DataView(memory.buffer).setBigUint64(p,BigInt(Date.now())*1000000n,true);
      return 0;
    },
    random_get(ptr,n){crypto.getRandomValues(new Uint8Array(memory.buffer,ptr,n));return 0},
    proc_exit(code){throw Error('SPIN '+code+' '+output.slice(-300))},
    fd_read(fd,p,n,out){new DataView(memory.buffer).setUint32(out,0,true);return 0}
  };
  // No filesystem or OS handles are exposed to the simulation.
  const instance=await WebAssembly.instantiate(await compiled,{
    wasi_snapshot_preview1:new Proxy(wasi,{get:(obj,key)=>obj[key]??(()=>8)})
  });
  const api=instance.exports;
  memory=api.memory;
  api._initialize();
  api.begin_sim(seed);
  const lanes=new Map(),light=Array(5).fill(0),sense=light.slice();
  let pending, frame,owner=-1,turn=0,parity=0,reserved=0;
  return function batch(){
    const frames=[];
    if(!output)api.advance_sim();
    for(const s of output.split('\n')){
      let m=s.match(/creates proc\s+(\d+) \((Traffic|Controller|Zone45Controller)\)/);
      if(m) pending=+m[1];
      m=s.match(/\[\(run (?:Traffic|Controller|Zone45Controller)\((\d)/);
      if(m && pending!==undefined){
        lanes.set(pending,+m[1]);pending=undefined;
        if(lanes.size===10)frame={step:parseInt(s),lane:-1,line:0,proc:'init',cmd:'init'};
        continue;
      }
      m=s.match(/^\s*(\d+):\s+proc\s+(\d+)\s+\((\w+):\d+\).*?\.pml:(\d+) \(state \d+\)\s+\[(.*)\]$/);
      if(m && frame){
        frames.push({...frame,light:light.slice(),sense:sense.slice(),owner,turn,parity,reserved});
        frame={step:+m[1],lane:lanes.get(+m[2]),proc:m[3],line:+m[4],cmd:m[5]};
        continue;
      }
      m=s.match(/^\s+(LIGHT|SENSE|TURN45|ZONE45_LOCK|WD_RESERVED|passage_parity)(?:\[(\d)\])? = (GREEN|RED|[01])\s*$/);
      if(!m||!frame)continue;
      const [,key,i,val]=m;
      if(key==='LIGHT')light[i]=Number(val==='GREEN');
      if(key==='SENSE')sense[i]=+val;
      if(key==='ZONE45_LOCK')owner=+val?frame.lane:-1;
      if(key==='TURN45')turn=+val;
      if(key==='WD_RESERVED')reserved=+val;
      if(key==='passage_parity')parity=+val;
    }
    if(!frames.length)throw Error('Нет шагов SPIN. '+output.slice(-240));
    output='';
    return frames;
  };
}
