const $ = id => document.getElementById(id);
const video = $('film'), cover = $('start'), jump = $('jump'), hint = $('hint');
const player = video.parentElement;
let idle, spinner;
function wake() {
  clearTimeout(idle);
  player.classList.remove('quiet');
  if (!video.paused) idle = setTimeout(() => player.classList.add('quiet'), 2400);
}
function show(message = '') {
  clearTimeout(spinner);
  hint.textContent = message;
  hint.hidden = !message;
}
function failed() {
  video.controls = true;
  cover.hidden = false;
  $('action').textContent = 'Erneut versuchen';
  show('Film konnte nicht geladen werden.');
  wake();
}
async function play(at) {
  if (video.error) video.load();
  if (Number.isFinite(at)) video.currentTime = at;
  else if (video.ended) video.currentTime = 0;
  show();
  try {
    await video.play();
  } catch (e) {
    if (video.error) failed();
    else if (e.name !== 'AbortError') {
      cover.hidden = false;
      show();
    }
  }
}
function month() {
  let pos = 1;
  while (pos < 12 && video.currentTime >= Number(jump.options[pos + 1].value)) pos++;
  $('month').textContent = cover.hidden ? jump.options[pos].text.split(' · ')[0] : 'Kapitel';
}
video.addEventListener('play', () => {
  cover.hidden = true;
  video.controls = true;
  month();
  wake();
});
video.addEventListener('timeupdate', month);
video.addEventListener('playing', () => show());
video.addEventListener('waiting', () => {
  clearTimeout(spinner);
  spinner = setTimeout(() => { if (!video.paused) show('Film lädt …'); }, 700);
});
video.addEventListener('pause', () => { if (!video.error) show(); wake(); });
video.addEventListener('ended', () => {
  video.controls = false;
  cover.hidden = false;
  $('action').textContent = 'Noch einmal abspielen';
  month();
});
video.addEventListener('error', failed);
cover.addEventListener('click', () => play());
jump.addEventListener('change', () => {
  const at = Number(jump.value);
  jump.selectedIndex = 0;
  jump.blur();
  play(at);
});
for (const name of ['pointermove','pointerdown','focusin']) player.addEventListener(name, wake);
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target === jump) return;
  wake();
  if (e.code === 'Space' && e.target !== cover && e.target !== video) {
    e.preventDefault();
    video.paused ? play() : video.pause();
  } else if (e.code === 'KeyF' && cover.hidden) {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (video.requestFullscreen) video.requestFullscreen().catch(() => video.webkitEnterFullscreen?.());
    else video.webkitEnterFullscreen?.();
  }
});
$('chapters').hidden = false;
cover.hidden = false;
video.controls = false;
const params = new URLSearchParams(location.search);
const seconds = Number(params.get('t'));
if (video.error) failed();
else if (params.has('t') && Number.isFinite(seconds) && seconds >= 0 && seconds < 940) {
  // Preserve the requested scene when autoplay requires an explicit tap.
  if (video.readyState >= 1) play(seconds);
  else video.addEventListener('loadedmetadata', () => play(seconds), {once:true});
} else if (params.has('start')) play();

