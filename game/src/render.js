// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// star chart is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Everything is procedural canvas work — gradients, arcs and lines —
// so the game needs no image asset at all.

import { FIELD, FONT, MISSION_SECONDS, PALETTE, SCAN, SHIP, STAR } from './config.js';
import { visibleLog } from './log.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const NEBULA_COLORS = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dataLabel = cachedLabel('DATA ');
  const fuelLabel = cachedLabel('FUEL ');
  const hullLabel = cachedLabel('HULL ');
  const bestLabel = cachedLabel('Best survey ');
  const finalLabel = cachedLabel('Survey ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    const grad = context.createLinearGradient(0, 0, FIELD.width, FIELD.height);
    grad.addColorStop(0, PALETTE.backdrop);
    grad.addColorStop(1, PALETTE.deep);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Nebula wash, seeded and fixed to the chart.
    for (const nebula of state.nebulas) {
      const g = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      g.addColorStop(0, NEBULA_COLORS[nebula.color]);
      g.addColorStop(1, 'rgba(5,7,15,0)');
      context.globalAlpha = 0.5;
      context.fillStyle = g;
      context.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
      context.globalAlpha = 1;
    }

    // Parallax starfield: far layers barely move with the ship, near ones drift.
    for (const star of state.stars) {
      const px = (star.x - state.ship.x * 0.012 * star.layer + FIELD.width) % FIELD.width;
      const py = (star.y - state.ship.y * 0.012 * star.layer + FIELD.height) % FIELD.height;
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
      context.globalAlpha = twinkle * (0.35 + star.layer * 0.2);
      context.fillStyle = '#dfe8ff';
      context.beginPath();
      context.arc(px, py, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    // Chart grid and the system's faint orbit rings.
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 80; x < FIELD.width; x += 80) { context.moveTo(x, 0); context.lineTo(x, FIELD.height); }
    for (let y = 80; y < FIELD.height; y += 80) { context.moveTo(0, y); context.lineTo(FIELD.width, y); }
    context.stroke();
    context.strokeStyle = PALETTE.ring;
    context.beginPath();
    context.arc(STAR.x, STAR.y, 260, 0, Math.PI * 2);
    context.arc(STAR.x, STAR.y, 470, 0, Math.PI * 2);
    context.stroke();
  }

  function drawFlare(state, flareX) {
    if (flareX <= 0) return;
    const grad = context.createLinearGradient(flareX - 260, 0, FIELD.width, 0);
    grad.addColorStop(0, 'rgba(229,83,75,0)');
    grad.addColorStop(1, 'rgba(229,83,75,0.55)');
    context.fillStyle = grad;
    context.fillRect(Math.max(0, flareX - 260), 0, FIELD.width - Math.max(0, flareX - 260), FIELD.height);
    context.strokeStyle = PALETTE.danger;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(flareX, 0);
    context.lineTo(flareX, FIELD.height);
    context.stroke();
    // The label rides just below the HUD, anchored to the front: inside the bar it
    // would sweep across the fuel/data/hull figures as the front closes in, and at
    // the right edge it collided with the HUD's survey figure.
    if (flareX < 1050) text('SOLAR FLARE', Math.min(flareX - 12, FIELD.width - 130), 70, 15, PALETTE.danger, 'right', '700');
  }

  function drawStar(state) {
    const pulse = 1 + 0.04 * Math.sin(state.time * 2.2);
    const glow = context.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 2.4 * pulse);
    glow.addColorStop(0, 'rgba(255,210,122,0.85)');
    glow.addColorStop(0.5, 'rgba(255,160,60,0.25)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius * 2.4 * pulse, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = STAR.color;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    text(STAR.name, STAR.x, STAR.y + STAR.radius + 22, 15, PALETTE.muted, 'center', '600');
  }

  function drawSite(state, site) {
    const surveyed = site.surveyed;
    const scanning = state.scan && state.scan.site === site;
    // Range ring while the ship is close enough to scan.
    const dx = state.ship.x - site.x;
    const dy = state.ship.y - site.y;
    if (!surveyed && Math.hypot(dx, dy) - site.radius < SCAN.range) {
      context.strokeStyle = scanning ? PALETTE.pulse : 'rgba(127,224,255,0.5)';
      context.lineWidth = scanning ? 3 : 1.5;
      context.setLineDash([8, 6]);
      context.beginPath();
      context.arc(site.x, site.y, site.radius + 26, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }

    if (site.kind === 'ice') {
      context.fillStyle = site.color;
      context.beginPath();
      context.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.75)';
      context.beginPath();
      context.arc(site.x - 10, site.y - 16, 14, 0, Math.PI * 2);
      context.arc(site.x + 14, site.y + 10, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(site.x - 18, site.y + 22);
      context.lineTo(site.x - 4, site.y + 2);
      context.lineTo(site.x + 12, site.y + 24);
      context.stroke();
    } else if (site.kind === 'storm') {
      context.save();
      context.beginPath();
      context.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
      context.clip();
      context.fillStyle = '#c97e35';
      context.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
      context.fillStyle = '#e8a34c';
      context.fillRect(site.x - site.radius, site.y - 26, site.radius * 2, 16);
      context.fillRect(site.x - site.radius, site.y + 12, site.radius * 2, 12);
      context.fillStyle = '#f2d06b';
      context.fillRect(site.x - site.radius, site.y - 6, site.radius * 2, 8);
      context.fillStyle = '#a85f22';
      context.beginPath();
      context.ellipse(site.x + 18, site.y + 8, 16, 8, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.strokeStyle = 'rgba(232,163,76,0.5)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(site.x, site.y, site.radius + 8, 0, Math.PI * 2);
      context.stroke();
    } else if (site.kind === 'derelict') {
      context.save();
      context.translate(site.x, site.y);
      context.rotate(-0.5 + 0.08 * Math.sin(state.time * 0.6));
      context.fillStyle = '#8a7f6e';
      context.fillRect(-26, -8, 52, 16);
      context.fillStyle = '#c9b8a3';
      context.fillRect(-14, -13, 22, 10);
      context.fillStyle = '#5d564a';
      context.fillRect(18, -4, 12, 8);
      context.restore();
      const blink = Math.sin(state.time * 3) > 0;
      context.fillStyle = blink ? '#ff6b5e' : '#5d2a24';
      context.beginPath();
      context.arc(site.x + 22, site.y - 12, 3, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'anomaly') {
      const breathe = 1 + 0.18 * Math.sin(state.time * 2.6);
      context.strokeStyle = site.color;
      context.lineWidth = 2.5;
      for (let ring = 0; ring < 3; ring += 1) {
        context.globalAlpha = 0.9 - ring * 0.25;
        context.beginPath();
        context.arc(site.x, site.y, (site.radius * 0.45 + ring * 12) * breathe, state.time * (0.6 + ring * 0.2), state.time * (0.6 + ring * 0.2) + Math.PI * 1.4);
        context.stroke();
      }
      context.globalAlpha = 1;
      context.fillStyle = '#efe4ff';
      context.beginPath();
      context.arc(site.x, site.y, 5, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'reef') {
      context.fillStyle = site.color;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        const cx = site.x + Math.cos(a) * 18;
        const cy = site.y + Math.sin(a) * 16;
        context.beginPath();
        context.moveTo(cx, cy - 16);
        context.lineTo(cx + 9, cy + 8);
        context.lineTo(cx - 9, cy + 8);
        context.closePath();
        context.fill();
      }
      context.fillStyle = 'rgba(255,255,255,0.8)';
      context.beginPath();
      context.arc(site.x, site.y, 4, 0, Math.PI * 2);
      context.fill();
    } else if (site.kind === 'depot') {
      context.fillStyle = '#3a4a6b';
      context.fillRect(site.x - 26, site.y - 5, 52, 10);
      context.fillStyle = '#f2d06b';
      context.beginPath();
      context.arc(site.x, site.y, 12, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#24304a';
      context.beginPath();
      context.arc(site.x, site.y, 5, 0, Math.PI * 2);
      context.fill();
    }

    // Surveyed mark: a small green tick above the site.
    if (surveyed) {
      context.strokeStyle = PALETTE.data;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(site.x - 8, site.y - site.radius - 14);
      context.lineTo(site.x - 2, site.y - site.radius - 6);
      context.lineTo(site.x + 10, site.y - site.radius - 20);
      context.stroke();
    }
    text(site.name, site.x, site.y + site.radius + 22, 15, surveyed ? PALETTE.data : PALETTE.text, 'center', '600');
    if (!surveyed) {
      text(`DATA +${site.value}`, site.x, site.y + site.radius + 40, 12, PALETTE.muted, 'center');
    }
  }

  function drawAsteroids(state) {
    context.fillStyle = '#7a7268';
    for (const rock of state.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.rot);
      context.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = rock.radius * (0.8 + 0.2 * Math.sin(i * 2.7));
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 16 + 8 * Math.sin(state.time * 34) + 4 * Math.sin(state.time * 61);
      const flame = context.createLinearGradient(-14, 0, -14 - flicker, 0);
      flame.addColorStop(0, 'rgba(255,179,71,0.95)');
      flame.addColorStop(1, 'rgba(255,90,40,0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-12, -5);
      context.lineTo(-14 - flicker, 0);
      context.lineTo(-12, 5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-12, -10);
    context.lineTo(-6, 0);
    context.lineTo(-12, 10);
    context.closePath();
    context.fill();
    context.fillStyle = '#5ec8e8';
    context.beginPath();
    context.arc(6, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();

    // Navigation target marker.
    if (state.target) {
      context.strokeStyle = 'rgba(232,238,252,0.7)';
      context.lineWidth = 1.5;
      context.setLineDash([4, 5]);
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(state.target.x, state.target.y);
      context.stroke();
      context.setLineDash([]);
      context.beginPath();
      context.arc(state.target.x, state.target.y, 10, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawPulse(state) {
    if (!state.pulse) return;
    context.strokeStyle = PALETTE.pulse;
    context.lineWidth = 2.5;
    context.globalAlpha = Math.max(0, 1 - state.pulse.radius / SCAN.pulseRadius);
    context.beginPath();
    context.arc(state.pulse.x, state.pulse.y, state.pulse.radius, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    if (state.scan) {
      const site = state.scan.site;
      const done = state.scan.progress;
      context.strokeStyle = PALETTE.pulse;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(site.x, site.y, site.radius + 34, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
      context.stroke();
      text(`SCANNING ${site.name}… ${Math.floor(done * 100)}%`, site.x, site.y - site.radius - 44, 14, PALETTE.pulse, 'center', '700');
    }
  }

  function bar(x, y, width, label, value, color) {
    text(label, x, y + 15, 13, PALETTE.muted, 'left', '700');
    context.fillStyle = '#131c33';
    context.fillRect(x, y + 20, width, 10);
    context.fillStyle = color;
    context.fillRect(x, y + 20, width * Math.max(0, Math.min(1, value / 100)), 10);
    text(`${Math.ceil(value)}`, x + width + 8, y + 15, 15, PALETTE.text, 'left', '700');
  }

  function drawHud(state, flareX) {
    context.fillStyle = 'rgba(5,7,15,0.72)';
    context.fillRect(0, 0, FIELD.width, 52);
    bar(24, 8, 170, 'FUEL', state.fuel, PALETTE.fuel);
    bar(270, 8, 170, 'DATA', state.data, PALETTE.data);
    bar(516, 8, 170, 'HULL', state.hull, state.hull < 30 ? PALETTE.danger : PALETTE.hull);
    const remain = Math.max(0, MISSION_SECONDS - state.time);
    const mm = String(Math.floor(remain / 60)).padStart(2, '0');
    const ss = String(Math.floor(remain % 60)).padStart(2, '0');
    text('FLARE', 762, 23, 13, PALETTE.muted, 'left', '700');
    text(`${mm}:${ss}`, 818, 23, 15, remain < 60 ? PALETTE.danger : PALETTE.text, 'left', '700');
    text(`flare ${Math.max(0, Math.round(flareX))}px out`, 762, 40, 12, PALETTE.dim, 'left');
    text(dataLabel(state.data) + '% surveyed', FIELD.width - 24, 23, 15, PALETTE.text, 'right', '700');
    text(`${state.stats.scans}/6 sites`, FIELD.width - 24, 40, 12, PALETTE.muted, 'right');

    // Captain's Log, bottom left.
    const entries = visibleLog(state);
    const logH = 26 + entries.length * 20;
    context.fillStyle = 'rgba(13,21,38,0.85)';
    context.fillRect(16, FIELD.height - 16 - logH, 470, logH);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(16, FIELD.height - 16 - logH, 470, logH);
    text("CAPTAIN'S LOG", 28, FIELD.height - logH + 4, 13, PALETTE.toast, 'left', '700');
    context.textBaseline = 'top';
    for (let i = 0; i < entries.length; i += 1) {
      text(`${entries[i].stamp}  ${entries[i].text}`, 28, FIELD.height - logH + 22 + i * 20, 13, PALETTE.muted, 'left');
    }
    context.textBaseline = 'alphabetic';

    text('W/↑ thrust · A D steer · S brake · E scan · click a site to navigate', FIELD.width - 24, FIELD.height - 24, 13, PALETTE.dim, 'right');

    // Discovery toast, top centre — sized to its text and kept clear of the survey
    // panel, which sits at the top right while a result is shown.
    if (state.toast) {
      const alpha = Math.min(1, (state.toast.until - state.time) / 1);
      context.globalAlpha = alpha;
      context.fillStyle = 'rgba(13,21,38,0.92)';
      context.font = `700 15px ${FONT}`;
      const tw = Math.min(520, context.measureText(state.toast.text).width + 48);
      const region = state.result ? FIELD.width - 380 - 24 : FIELD.width;
      const tx = Math.max(24, (region - tw) / 2);
      context.fillRect(tx, 64, tw, 34);
      context.strokeStyle = PALETTE.toast;
      context.strokeRect(tx, 64, tw, 34);
      text(state.toast.text, tx + tw / 2, 86, 15, PALETTE.toast, 'center', '700');
      context.globalAlpha = 1;
    }
  }

  function drawResultPanel(state) {
    if (!state.result) return;
    const site = state.result.site;
    const x = FIELD.width - 380;
    const y = 64;
    context.fillStyle = 'rgba(13,21,38,0.94)';
    context.fillRect(x, y, 356, 168);
    context.strokeStyle = PALETTE.data;
    context.lineWidth = 1.5;
    context.strokeRect(x, y, 356, 168);
    text('SURVEY COMPLETE', x + 18, y + 28, 13, PALETTE.data, 'left', '700');
    text(site.name, x + 18, y + 58, 24, PALETTE.text, 'left', '700');
    text(site.title, x + 18, y + 84, 16, PALETTE.toast, 'left', '600');
    wrapText(site.detail, x + 18, y + 108, 320, 18, 14, PALETTE.muted);
    // Right-aligned: the centred end panel reaches x 960, so a left-aligned total
    // would run under it.
    text(`DATA +${site.value}  ·  total ${Math.round(state.data)}%`, x + 338, y + 150, 14, PALETTE.data, 'right', '700');
  }

  function wrapText(value, x, y, maxWidth, lineHeight, size, color) {
    const words = value.split(' ');
    let line = '';
    let cy = y;
    context.font = `${size}px ${FONT}`;
    context.textAlign = 'left';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (context.measureText(test).width > maxWidth && line) {
        context.fillStyle = color;
        context.fillText(line, x, cy);
        line = word;
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    context.fillStyle = color;
    context.fillText(line, x, cy);
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,21,38,0.95)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.toast, 'center', '700');
  }

  const TITLE_LINES = [
    'Survey the Halcyon system before the solar flare arrives.',
    'Six sites. One ship. Fuel is the route.',
    'Thrust W / ↑ · steer A D / ← → · brake S · scan E.',
    'Click a site on the chart to fly there.',
    '',
  ];

  /** Paint one frame: the chart, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, flareXValue) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(state);
    drawFlare(state, flareXValue);
    drawStar(state);
    for (const site of state.sites) drawSite(state, site);
    drawAsteroids(state);
    drawShip(state);
    drawPulse(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? bestLabel(best) + '% surveyed' : 'First flight: map all six sites.';
      drawPanel('LUMEN DRIFT', TITLE_LINES, 'Press Space or click to launch', PALETTE.toast);
      return;
    }
    drawHud(state, flareXValue);
    drawResultPanel(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The flare waits for no one — but it will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const won = state.over === 'win';
      const title = won ? 'SURVEY COMPLETE' : 'MISSION LOST';
      const lines = won
        ? [
            `All six sites mapped. The Halcyon system is charted.`,
            `Time ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')} · fuel burned ${Math.round(state.stats.fuelBurned)} · distance ${Math.round(state.stats.distance)} px`,
            `${finalLabel(state.data)}% surveyed · best ${best}%`,
          ]
        : [
            state.overReason,
            `Survey reached ${Math.round(state.data)}% · ${state.stats.scans}/6 sites mapped.`,
            `${finalLabel(state.data)}% surveyed · best ${best}%`,
          ];
      drawPanel(title, lines, 'Press Space or click to fly again', won ? PALETTE.data : PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
