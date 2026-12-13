// A local cue sheet keeps the film independent of autoplay, buffering and
// mute. While audio plays, gently phase-lock the camera to its media clock.
export function createScore(audio,button,length) {
  let enabled=true, blocked=false, failed=false, running=false, time=0, attempt=0, pending=false;
  let advancedTo, cuePending=false, waitingSince;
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
    advancedTo=seconds+dt;
    if(running&&enabled&&!blocked&&!failed&&!pending&&!audio.paused&&!audio.seeking&&audio.readyState>=3){
      // The media clock can be coarse or lag behind the display. Pull only
      // the camera towards it, even when a frame takes longer than 160 ms.
      const drift=audio.currentTime-advancedTo;
      if(Number.isFinite(drift)&&Math.abs(drift)>=.012)
        advancedTo+=Math.max(-.035*dt,Math.min(.035*dt,drift*(1-Math.exp(-dt*2))));
    }
    return advancedTo;
  }
  function cue() {
    cuePending=audio.readyState<1;
    if(!cuePending&&time<length&&Math.abs(audio.currentTime-time)>.04)audio.currentTime=time;
  }
  function stop(){
    ++attempt;pending=false;cuePending=false;waitingSince=undefined;
    if(!audio.paused)audio.pause();
  }
  function play(){
    if(!running||pending||!enabled||failed||blocked||time>=length)return;
    cue();
    waitingSince=time;
    const token=++attempt;
    pending=true;
    audio.play().then(()=>{
      if(token!==attempt)return;
      pending=false;paint();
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
    // A direct jump to a different shot is distinct from a slow frame.
    const jumped=Math.abs(seconds-(advancedTo??time))>.16;
    advancedTo=undefined;
    time=seconds;
    const next=playing&&time<length;
    if(next!==running) {
      running=next;
      if(running)play();else stop();
    }else if(jumped&&running&&enabled&&!blocked&&!failed)cue();
  }
  audio.addEventListener('loadedmetadata',()=>{if(cuePending)cue();});
  audio.addEventListener('waiting',()=>{
    if(running&&enabled&&!audio.seeking&&!blocked&&!failed)waitingSince??=time;
  });
  audio.addEventListener('playing',()=>{
    // Recover once after a long, genuine interruption, never on a frame
    // timer. Short buffering gaps are absorbed by the camera.
    const since=waitingSince;
    waitingSince=undefined;
    if(since!==undefined&&time-since>1.5&&running&&enabled&&!audio.seeking&&time-audio.currentTime>1.5)cue();
  });
  audio.addEventListener('error',()=>{failed=true;stop();paint();});
  button.onclick=toggle;
  paint();
  return {sync,unlock,toggle,advance};
}
