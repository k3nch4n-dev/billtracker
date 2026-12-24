// กระดาษปฏิทินพลิกแบบโค้งงอ: แบ่งแผ่นเป็นแถบต่อกัน แต่ละแถบงอต่อจากแถบบน ขอบล่างจึงม้วนขึ้นก่อนแล้วทั้งแผ่นค่อยตาม
const STRIPS = 18;
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => t * t * (3 - 2 * t);

/** สร้างแผ่นโค้งจากหน้า page วางใน holder คืน { set(p), remove() } p = 0 แผ่นเรียบ, 1 พลิกพ้นไปแล้ว */
export function paper(page, holder) {
  const h = holder.querySelector('.cal-page').offsetHeight / STRIPS;
  const root = document.createElement('div');
  root.className = 'paper'; root.inert = true; root.setAttribute('aria-hidden', 'true');
  const strips = [], shades = [];
  let parent = root;
  for (let i = 0; i < STRIPS; i++) {
    const s = document.createElement('div'); s.className = 'paper-strip'; s.style.top = (i ? h : 0) + 'px'; s.style.height = h + 'px';
    const face = document.createElement('div'); face.className = 'paper-face';
    const copy = page.cloneNode(true); copy.style.top = -i * h + 'px'; copy.style.height = h * STRIPS + 'px';
    const shade = document.createElement('div'); shade.className = 'paper-shade';
    face.append(copy, shade);
    const back = document.createElement('div'); back.className = 'paper-back';
    s.append(face, back); parent.append(s); parent = s;
    strips.push(s); shades.push(shade);
  }
  holder.append(root);
  return {
    set(p) {
      const lift = 96 * smooth(clamp((p - .1) / .9)); // ทั้งแผ่นยกจากห่วง
      const curl = 64 * Math.sin(Math.PI * Math.pow(clamp(p), .75)); // ความโค้ง มากสุดกลางทาง
      let angle = 0;
      strips.forEach((s, i) => {
        // แถบล่างงอมากกว่าแถบบน
        const a = i ? curl * i / (STRIPS * (STRIPS - 1) / 2) : lift;
        angle += a;
        s.style.transform = `rotateX(${a.toFixed(2)}deg)`;
        shades[i].style.opacity = (.13 * Math.sin(Math.min(angle, 90) * Math.PI / 180)).toFixed(3);
      });
      root.style.opacity = 1 - smooth(clamp((p - .55) / .4));
    },
    remove() { root.remove(); },
  };
}

/** สปริงหน่วงพอดี: เริ่มจากความเร็วของนิ้ว แล้วค่อยๆ นิ่ง คืนฟังก์ชันหยุด */
export function spring(from, to, velocity, onStep, onEnd, stiffness = 90) {
  const w = Math.sqrt(stiffness);
  const x0 = from - to, c = velocity + w * x0;
  let start = null, id = 0;
  const frame = (now) => {
    start ??= now;
    const t = (now - start) / 1000;
    const x = (x0 + c * t) * Math.exp(-w * t);
    if (t > .1 && Math.abs(x) < .004) { onStep(to); onEnd(); return; }
    onStep(to + x);
    id = requestAnimationFrame(frame);
  };
  id = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(id);
}
