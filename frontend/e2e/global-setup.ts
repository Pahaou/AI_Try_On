import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { CAMERA_FILE, FACE_FILE, OUTPUT_DIR } from './fixtures';

/** Vẽ một khuôn mặt đủ giống thật để MediaPipe nhận ra, nên không cần đưa ảnh người thật vào kho mã. */
function drawFace() {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 1000;
  const g = canvas.getContext('2d')!;
  const [skin, shadow, lip] = ['#f0cdb8', '#c99a80', '#c98080'];
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
  };

  g.fillStyle = '#dfe3e6';
  g.fillRect(0, 0, 800, 1000);
  ellipse(400, 420, 265, 330, '#2a1c16');
  g.fillStyle = shadow;
  g.fillRect(310, 720, 180, 280);
  const light = g.createRadialGradient(370, 430, 60, 400, 480, 330);
  light.addColorStop(0, skin);
  light.addColorStop(1, shadow);
  ellipse(400, 490, 220, 290, light);

  for (const x of [305, 495]) {
    g.filter = 'blur(6px)';
    ellipse(x, 435, 62, 34, shadow);
    g.filter = 'none';
    ellipse(x, 440, 44, 18, '#e9e4df');
    ellipse(x, 440, 17, 17, '#4a2f1e');
    ellipse(x, 440, 8, 8, '#111');
    ellipse(x + 5, 435, 4, 4, '#fff');
    g.strokeStyle = '#22150f';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x, 440, 46, 20, 0, Math.PI, 0);
    g.stroke();
    g.lineWidth = 13;
    g.beginPath();
    g.ellipse(x, 405, 60, 22, 0, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }

  g.filter = 'blur(5px)';
  g.strokeStyle = shadow;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(380, 440);
  g.quadraticCurveTo(365, 540, 355, 565);
  g.quadraticCurveTo(400, 600, 445, 565);
  g.stroke();
  g.filter = 'none';
  for (const x of [380, 420]) ellipse(x, 575, 9, 5, '#3a1f18');

  g.fillStyle = lip;
  g.beginPath();
  g.moveTo(315, 665);
  g.quadraticCurveTo(370, 630, 400, 645);
  g.quadraticCurveTo(430, 630, 485, 665);
  g.quadraticCurveTo(400, 735, 315, 665);
  g.fill();
  g.fillStyle = '#5d2a2a';
  g.beginPath();
  g.moveTo(325, 666);
  g.quadraticCurveTo(400, 662, 475, 666);
  g.quadraticCurveTo(400, 674, 325, 666);
  g.fill();
  return canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
}

export default async function setup() {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  const face = Buffer.from(await page.evaluate(drawFace), 'base64');
  await browser.close();

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(FACE_FILE, face);
  // Camera giả của Chrome nhận MJPEG, tức các khung JPEG nối nhau; một khung được lặp lại
  await writeFile(CAMERA_FILE, face);
}
