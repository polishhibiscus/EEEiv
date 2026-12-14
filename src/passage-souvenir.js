import { days } from './data/tripData.js';

// Draw only when the passenger requests a copy. Reuse the decoded locomotive
// and vector dies so saving works without a server or passenger information.
export function saveSouvenir(train, stops, places, dies, ink) {
  const sheet = document.createElement('canvas');
  sheet.width = 1080;
  sheet.height = 1480;
  const c = sheet.getContext('2d');
  const navy = '#112f39',
    paper = '#fff3d8',
    vermilion = '#a44228';
  const mono = 'monospace',
    serif = '"Instrument Serif", Georgia, serif';
  function print(value, x, y, font, color = navy, align = 'left') {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y);
  }
  function circle(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (color) {
      c.fillStyle = color;
      c.fill();
    } else c.stroke();
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }

  rect(0, 0, 1080, 1480, navy);
  rect(44, 44, 992, 1392, paper);
  print('EEE  /  INDUSTRIAL VISIT', 94, 118, 'bold 29px ' + mono);
  print('22 JAN — 04 FEB 2027', 986, 118, '28px ' + mono, navy, 'right');
  rect(94, 148, 892, 3, navy);
  print('Kottayam to Ernakulam', 540, 288, '110px ' + serif, navy, 'center');

  c.save();
  c.beginPath();
  c.rect(44, 330, 992, 450);
  c.clip();
  const sky = c.createLinearGradient(0, 330, 0, 780);
  sky.addColorStop(0, '#92bfc3');
  sky.addColorStop(0.6, '#fbdba4');
  rect(44, 330, 992, 450, sky);
  circle(818, 462, 93, '#ffb342');
  for (const [i, tint] of ['#91acaa', '#709295', '#3a6b6b', '#174952'].entries()) {
    c.fillStyle = tint;
    c.beginPath();
    c.moveTo(0, 810);
    for (let x = 0; x <= 1100; x += 5) {
      const y =
        463 +
        i * 70 +
        55 * Math.sin(x * 0.006 + 2 * i) +
        12 * Math.cos(x * 0.018 + i * 3) +
        4 * Math.sin(x * 0.09);
      c.lineTo(x, y);
    }
    c.lineTo(1100, 810);
    c.fill();
  }
  // Rail viaduct in the same three-quarter perspective as the express.
  c.fillStyle = navy;
  c.beginPath();
  c.moveTo(0, 464);
  c.lineTo(1080, 818);
  c.lineTo(1080, 810);
  c.lineTo(0, 810);
  c.fill();
  for (const [x, y, r] of [
    [136, 570, 67],
    [325, 636, 82],
    [555, 718, 100],
    [836, 815, 118],
  ]) {
    c.beginPath();
    c.arc(x, y + r, r, Math.PI, Math.PI * 2);
    c.lineTo(x + r, 800);
    c.lineTo(x - r, 800);
    c.fillStyle = '#396968';
    c.fill();
  }
  if (train.naturalWidth) c.drawImage(train, -467, 206, 1380, 690);
  c.restore();

  print('14 DAYS    /    08 STOPS', 94, 863, 'bold 30px ' + mono);
  print('JOURNEY COMPLETE', 986, 863, 'bold 28px ' + mono, vermilion, 'right');
  for (const [i, id] of stops.entries()) {
    const x = 207 + (i % 4) * 222,
      y = 970 + Math.floor(i / 4) * 225;
    c.save();
    c.translate(x, y);
    c.rotate(i % 2 ? 0.13 : -0.15);
    c.scale(2.48, 2.48);
    c.strokeStyle = ink[i];
    c.lineWidth = 1.36;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    circle(0, 0, 25);
    c.setLineDash([0.45, 3]);
    circle(0, 0, 21.6);
    c.setLineDash([]);
    c.translate(-16, -16);
    c.stroke(new Path2D(dies[i]));
    c.restore();
    print(places[id].name, x, y + 102, '38px ' + serif, navy, 'center');
    print(days[places[id].day].date.slice(4).toUpperCase(), x, y + 133, '21px ' + mono, ink[i], 'center');
  }
  for (let i = 0; i < 45; i++) rect(94 + i * 20, 1358, 11, 2, navy);
  for (const x of [44, 1036]) circle(x, 1362, 22, navy);
  print('SOUVENIR   /   EEE IV', 94, 1411, '24px ' + mono);
  print('WAP-7    30458', 986, 1411, '24px ' + mono, navy, 'right');
  sheet.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'EEE-IV-journey.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  });
}
