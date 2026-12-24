// Takes a photo on the device and writes the date, time and place onto the picture itself.
import { store } from './store.js';
import { A, U, $, render, fail, say, leaving } from './engine.js';
import { h, T, ic, btn, photo } from './kit.js';
import { stamp } from '../core/time.js';
export const C = { shots: {}, on: null, err: '', line: '' }; let stream;
export const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; C.on = null; };
export const clearShots = () => { stop(); C.shots = {}; C.err = ''; };
const FACE = '<svg class="guide" viewBox="0 0 75 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><ellipse cx="37.500" cy="42" rx="19" ry="25"/></svg>', BODY = '<svg class="guide" viewBox="0 0 75 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle cx="37.500" cy="15" r="7"/><path d="M26 27q11.500-6 23 0l4 27-5 1-3-15v52H30V40l-3 15-5-1zM37.500 60v32"/></svg>';
// key: selfie or groom
export function camera(key, line) {
  C.line = line; const id = C.shots[key], face = key === 'selfie';
  if (id) return `<div class="cam" id="cam-${key}-done">${id === 'sample' ? photo('sample', { full: !face }).replace('<figure class="ph', '<figure style="position:absolute;inset:0;aspect-ratio:auto;border-radius:0" class="ph') : `<img src="${store.src(id)}" alt="${face ? T('Your selfie') : T('Your uniform photo')}">`}${id === 'sample' ? `<div class="ov"><b>${stamp(Date.now()).split(', ')[1]}</b>${h(stamp(Date.now()).split(', ')[0])}, ${h(line)}<br>${T('Sample photo')}</div>` : ''}</div>`;
  if (C.on === key) return `<div class="cam ${face ? 'me' : ''}" id="cam-${key}-on" data-keep><video playsinline muted autoplay></video>${face ? FACE : BODY}<div class="ov"><b id="cam-t">${stamp(Date.now()).split(', ')[1]}</b>${h(stamp(Date.now()).split(', ')[0])}, ${h(line)}</div><span class="flash"></span></div>`;
  return `<div class="cam" id="cam-${key}-off">${face ? FACE : BODY}<div class="msg">${ic('cam')}<p>${C.err ? h(C.err) : face ? T('Look at the camera with your face inside the shape.') : T('Stand back so your whole uniform fits inside the shape.')}</p><div class="row" style="justify-content:center">${btn(T('Open camera'), 'camon', key, 'p')}<label class="b" style="margin:0;color:var(--ink);cursor:pointer;position:relative">${T('Choose a photo')}<input type="file" accept="image/*" capture="${face ? 'user' : 'environment'}" data-c="camfile" name="${key}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%"></label></div>${store.S.setup.main.sample ? btn(T('Use a sample photo'), 'camsample', key, '', 'style="color:var(--ink)"') : ''}</div></div>`;
}
export const shutter = key => C.shots[key] ? btn(ic('cam') + T('Take it again'), 'camagain', key) : C.on === key ? `<button class="shot" data-a="snap" data-v="${key}" aria-label="${T('Take the photo')}"></button>` : '';
A.camon = async key => {
  stop(); C.err = '';
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: key === 'selfie' ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); C.on = key; render(); const v = $('.cam video'); if (!v) return stop(); v.srcObject = stream; await v.play().catch(() => {}); leaving(stop); }
  catch { stop(); C.err = T('The camera is not available here. Choose a photo instead.'); render(); }
};
async function keep(src, w, h0, key) {
  const c = document.createElement('canvas'), W = 600, H = 800, k = Math.max(W / w, H / h0), x = c.getContext('2d'); c.width = W; c.height = H; x.drawImage(src, (W - w * k) / 2, (H - h0 * k) / 2, w * k, h0 * k);
  const g = x.createLinearGradient(0, H - 150, 0, H), [d, t] = stamp(Date.now()).split(', '); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000d'); x.fillStyle = g; x.fillRect(0, H - 150, W, 150); x.fillStyle = '#fff'; x.font = '600 46px Outfit, sans-serif'; x.fillText(t, 24, H - 58); x.font = '500 22px Hind, sans-serif'; x.fillText(`${d}, ${C.line}`, 24, H - 24);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); C.shots[key] = await store.upload(new File([b], `${key}.jpg`, { type: 'image/jpeg' }), key === 'selfie' ? 'selfie' : 'grooming', store.me.emp); stop(); render();
}
A.snap = async key => { const v = $('.cam video'); if (!v?.videoWidth) return say(T('The camera is still starting. Try again in a moment.')); $('.cam').classList.add('snap'); await keep(v, v.videoWidth, v.videoHeight, key); };
A.camfile = async (_, el) => { const f = el.files[0]; if (!f) return; try { const b = await createImageBitmap(f); await keep(b, b.width, b.height, el.name); } catch (e) { fail(e.name === 'Refusal' ? e : Object.assign(new Error(T('That file is not a photo we can read. Choose a JPG or PNG.')), { name: 'Refusal' })); } };
A.camsample = key => { C.shots[key] = 'sample'; render(); }; A.camagain = key => { delete C.shots[key]; render(); };
