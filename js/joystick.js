/**
 * Analógico fixo no canto: toque no círculo e arraste.
 * Deadzone só na saída; visual segue o dedo.
 */
export function bindVirtualJoystick(base, stick, onAnalog) {
  const radius = 52;
  const dead = 0.1;

  let touchId = null;
  let pointerId = null;
  let centerX = 0;
  let centerY = 0;

  const readCenter = () => {
    const rect = base.getBoundingClientRect();
    centerX = rect.left + rect.width / 2;
    centerY = rect.top + rect.height / 2;
  };

  const setOutput = (rawX, rawY, visualX, visualY) => {
    stick.style.transform = `translate(${visualX}px, ${visualY}px)`;
    const mag = Math.hypot(rawX, rawY);
    if (mag < dead) {
      onAnalog(0, 0, false);
      return;
    }
    const pull = Math.min(1, (mag - dead) / (1 - dead));
    const nx = (rawX / mag) * pull;
    const ny = (rawY / mag) * pull;
    onAnalog(nx, ny, true);
  };

  const reset = () => {
    touchId = null;
    pointerId = null;
    stick.style.transform = 'translate(0px, 0px)';
    stick.classList.remove('joystick-stick--active');
    onAnalog(0, 0, false);
  };

  const fromDelta = (dx, dy) => {
    const len = Math.hypot(dx, dy);
    let vx = dx;
    let vy = dy;
    if (len > radius) {
      vx = (dx / len) * radius;
      vy = (dy / len) * radius;
    }
    stick.classList.add('joystick-stick--active');
    setOutput(vx / radius, vy / radius, vx, vy);
  };

  const findTouch = (list, id) => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].identifier === id) return list[i];
    }
    return null;
  };

  base.addEventListener(
    'touchstart',
    (e) => {
      if (touchId !== null || pointerId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      readCenter();
      touchId = t.identifier;
      fromDelta(t.clientX - centerX, t.clientY - centerY);
    },
    { passive: false }
  );

  base.addEventListener(
    'touchmove',
    (e) => {
      if (touchId === null) return;
      const t = findTouch(e.touches, touchId);
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      fromDelta(t.clientX - centerX, t.clientY - centerY);
    },
    { passive: false }
  );

  const touchEnd = (e) => {
    if (touchId === null) return;
    const t = findTouch(e.changedTouches, touchId);
    if (!t) return;
    e.stopPropagation();
    reset();
  };

  base.addEventListener('touchend', touchEnd, { passive: false });
  base.addEventListener('touchcancel', touchEnd, { passive: false });

  const onPointerMove = (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    e.preventDefault();
    fromDelta(e.clientX - centerX, e.clientY - centerY);
  };

  const onPointerEnd = (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerEnd);
    window.removeEventListener('pointercancel', onPointerEnd);
    reset();
  };

  base.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') return;
      if (touchId !== null || pointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      readCenter();
      pointerId = e.pointerId;
      base.setPointerCapture(e.pointerId);
      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
      fromDelta(e.clientX - centerX, e.clientY - centerY);
    },
    { passive: false }
  );
}