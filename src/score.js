// A local cue sheet keeps the film independent of autoplay, buffering and
// mute. While audio plays, gently phase-lock the camera to its media clock.
export function createScore(audio,button,length) {
  let enabled=true, blocked=false, failed=false, running=false, time=0, attempt=0, pending=false;
  const label=button.querySelector('span');
  audio.volume=.38;
  function paint() {
    const active=enabled&&!blocked&&!failed;
    const text=failed?'Musik nicht verfügbar':active?'Musik aus':'Musik an';
    label.textContent=text;
    button.title=failed?text:active?'Musik ausschalten (M)':'Musik einschalten (M)';
    button.setAttribute('aria-pressed',String(active));
    button.classList.toggle('needs-gesture',blocked&&enabled);
    button.disabled=failed;
  }
  function advance(seconds,dt) {
    const next=seconds+dt;
    if(!running||!enabled||blocked||failed||pending||audio.paused||audio.seeking||audio.readyState<3)return next;
    // Ignore time quantization and correct small deviations over many frames.
    // Large discontinuities (seek, stalled audio) are resolved by align().
    const drift=audio.currentTime-next;
    if(!Number.isFinite(drift)||Math.abs(drift)<.012||Math.abs(drift)>.16)return next;
    return next+Math.max(-.035*dt,Math.min(.035*dt,drift*(1-Math.exp(-dt*2))));
  }
  function align(force=false) {
    if(audio.readyState<1||audio.seeking||time>=length)return;
    if(force||Math.abs(audio.currentTime-time)>.16)audio.currentTime=time;
  }
  function stop(){
    ++attempt;pending=false;
    if(!audio.paused)audio.pause();
  }
  function play(){
    if(!running||pending||!enabled||failed||blocked||time>=length)return;
    align(true);
    const token=++attempt;
    pending=true;
    audio.play().then(()=>{
      if(token!==attempt)return;
      pending=false;align();paint();
    }).catch(error=>{
      if(token!==attempt)return;
      pending=false;
      if(error.name==='NotAllowedError')blocked=true;
      else if(error.name!=='AbortError')failed=true;
      paint();
    });
  }
  function unlock(){
    if(enabled&&blocked&&!failed){
      blocked=false;paint();play();
    }
  }
  function toggle(){
    if(failed)return;
    if(blocked){unlock();return;}
    enabled=!enabled;
    if(enabled)play();else stop();
    paint();
  }
  function sync(seconds,playing){
    time=seconds;
    const next=playing&&time<length;
    if(next!==running) {
      running=next;
      if(running)play();else stop();
    }else if(running&&enabled&&!blocked&&!pending&&!failed&&!audio.paused){
      align();
    }
  }
  audio.addEventListener('loadedmetadata',()=>align(true));
  audio.addEventListener('error',()=>{failed=true;stop();paint();});
  button.onclick=toggle;
  paint();
  return {sync,unlock,toggle,advance};
}
