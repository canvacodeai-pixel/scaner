const LETTERS = ["A", "B", "C", "D", "E"];
const SHEET_WIDTH = 1240;
const SHEET_HEIGHT = 1754;
const MARKER_SIZE = 66;
const STORAGE_KEY = "scanjawab-config-v1";

const state = {
  examTitle: "Ujian Harian IPA",
  questionCount: 20,
  choiceCount: 5,
  maxScore: 100,
  answerKey: [],
  previewImage: null,
  previewRotation: 0,
  lastResults: [],
  scanMeta: null,
  cameraStream: null,
};

const dom = {
  examTitle: document.getElementById("examTitle"),
  questionCount: document.getElementById("questionCount"),
  choiceCount: document.getElementById("choiceCount"),
  maxScore: document.getElementById("maxScore"),
  answerKeyGrid: document.getElementById("answerKeyGrid"),
  sheetCanvas: document.getElementById("sheetCanvas"),
  previewCanvas: document.getElementById("previewCanvas"),
  analysisCanvas: document.getElementById("analysisCanvas"),
  hiddenCanvas: document.getElementById("hiddenCanvas"),
  studentName: document.getElementById("studentName"),
  studentId: document.getElementById("studentId"),
  scoreValue: document.getElementById("scoreValue"),
  correctCount: document.getElementById("correctCount"),
  incorrectCount: document.getElementById("incorrectCount"),
  scanSummary: document.getElementById("scanSummary"),
  resultsTableBody: document.getElementById("resultsTableBody"),
  sheetUpload: document.getElementById("sheetUpload"),
  scanCurrentBtn: document.getElementById("scanCurrentBtn"),
  analysisStatus: document.getElementById("analysisStatus"),
  detectionThreshold: document.getElementById("detectionThreshold"),
  thresholdValue: document.getElementById("thresholdValue"),
  startCameraBtn: document.getElementById("startCameraBtn"),
  captureBtn: document.getElementById("captureBtn"),
  cameraFeed: document.getElementById("cameraFeed"),
};

function init() {
  restoreState();
  syncStateFromControls();
  buildAnswerKeyUI();
  drawSheet();
  renderPreviewPlaceholder();
  renderAnalysisPlaceholder();
  renderResults([]);
  bindEvents();
}

function syncStateFromControls() {
  state.examTitle = dom.examTitle.value.trim() || "Ujian";
  state.questionCount = clamp(Number(dom.questionCount.value) || 20, 1, 60);
  state.choiceCount = clamp(Number(dom.choiceCount.value) || 5, 4, 5);
  state.maxScore = Math.max(1, Number(dom.maxScore.value) || 100);
  dom.questionCount.value = state.questionCount;
  dom.choiceCount.value = state.choiceCount;
  dom.maxScore.value = state.maxScore;

  if (state.answerKey.length !== state.questionCount) {
    state.answerKey = Array.from({ length: state.questionCount }, (_, index) => state.answerKey[index] || null);
  }

  persistState();
}

function bindEvents() {
  document.getElementById("generateSheetBtn").addEventListener("click", () => {
    syncStateFromControls();
    buildAnswerKeyUI();
    drawSheet();
  });

  document.getElementById("printSheetBtn").addEventListener("click", () => window.print());

  document.getElementById("clearAnswerKeyBtn").addEventListener("click", () => {
    state.answerKey = state.answerKey.map(() => null);
    buildAnswerKeyUI();
    drawSheet();
  });

  document.getElementById("fillAlternatingBtn").addEventListener("click", () => {
    state.answerKey = state.answerKey.map((_, index) => LETTERS[index % Math.min(3, state.choiceCount)]);
    buildAnswerKeyUI();
    drawSheet();
  });

  document.getElementById("loadDemoBtn").addEventListener("click", loadDemo);
  document.getElementById("rotateBtn").addEventListener("click", rotatePreview);
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
  document.getElementById("startCameraBtn").addEventListener("click", startCamera);
  document.getElementById("captureBtn").addEventListener("click", captureCameraFrame);
  document.getElementById("scanCurrentBtn").addEventListener("click", runScan);
  dom.sheetUpload.addEventListener("change", onFileUpload);
  dom.detectionThreshold.addEventListener("input", () => {
    dom.thresholdValue.textContent = `${Math.round(Number(dom.detectionThreshold.value) * 100)}%`;
    persistState();
  });

  [dom.studentName, dom.studentId].forEach((input) => {
    input.addEventListener("input", persistState);
  });

  ["examTitle", "questionCount", "choiceCount", "maxScore"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => {
      syncStateFromControls();
      buildAnswerKeyUI();
      drawSheet();
    });
  });

  window.addEventListener("beforeunload", stopCamera);
}

function buildAnswerKeyUI() {
  dom.answerKeyGrid.innerHTML = "";

  for (let i = 0; i < state.questionCount; i += 1) {
    const row = document.createElement("div");
    row.className = "answer-key-row";

    const label = document.createElement("div");
    label.className = "question-label";
    label.textContent = String(i + 1).padStart(2, "0");
    row.appendChild(label);

    for (let j = 0; j < state.choiceCount; j += 1) {
      const choice = LETTERS[j];
      const button = document.createElement("button");
      button.type = "button";
      button.className = `answer-pill${state.answerKey[i] === choice ? " is-active" : ""}`;
      button.textContent = choice;
      button.addEventListener("click", () => {
        state.answerKey[i] = state.answerKey[i] === choice ? null : choice;
        persistState();
        buildAnswerKeyUI();
        drawSheet();
      });
      row.appendChild(button);
    }

    dom.answerKeyGrid.appendChild(row);
  }
}

function drawSheet() {
  const ctx = dom.sheetCanvas.getContext("2d");
  ctx.clearRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

  const gradient = ctx.createLinearGradient(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  gradient.addColorStop(0, "#fbf2e6");
  gradient.addColorStop(1, "#ffffff");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHEET_WIDTH, 210);

  drawMarkers(ctx);
  drawHeader(ctx);
  drawQuestionGrid(ctx);
}

function drawMarkers(ctx) {
  const positions = [
    [60, 60],
    [SHEET_WIDTH - 60 - MARKER_SIZE, 60],
    [60, SHEET_HEIGHT - 60 - MARKER_SIZE],
    [SHEET_WIDTH - 60 - MARKER_SIZE, SHEET_HEIGHT - 60 - MARKER_SIZE],
  ];

  ctx.fillStyle = "#111111";
  positions.forEach(([x, y]) => {
    ctx.fillRect(x, y, MARKER_SIZE, MARKER_SIZE);
    ctx.clearRect(x + 14, y + 14, MARKER_SIZE - 28, MARKER_SIZE - 28);
    ctx.fillRect(x + 22, y + 22, MARKER_SIZE - 44, MARKER_SIZE - 44);
  });
}

function drawHeader(ctx) {
  ctx.fillStyle = "#17231f";
  ctx.font = "700 48px 'Space Grotesk'";
  ctx.fillText("ScanJawab", 110, 122);

  ctx.font = "500 24px 'Space Grotesk'";
  ctx.fillStyle = "#8f4519";
  ctx.fillText(state.examTitle, 110, 158);

  ctx.font = "400 20px 'IBM Plex Mono'";
  ctx.fillStyle = "#60706a";
  ctx.fillText("Isi nama, nomor peserta, lalu arsir bubble dengan jelas.", 110, 196);

  drawField(ctx, 110, 248, 610, 62, "Nama siswa");
  drawField(ctx, 740, 248, 390, 62, "Nomor peserta");

  ctx.fillStyle = "#17231f";
  ctx.font = "700 20px 'Space Grotesk'";
  ctx.fillText("Petunjuk:", 110, 364);
  ctx.font = "400 18px 'Space Grotesk'";
  ctx.fillText("1. Gunakan pensil/pena gelap untuk menandai satu jawaban.", 110, 396);
  ctx.fillText("2. Pastikan keempat marker hitam tidak tertutup saat difoto.", 110, 424);
  ctx.fillText("3. Foto dari atas agar proses scan lebih akurat.", 110, 452);
}

function drawField(ctx, x, y, width, height, label) {
  ctx.fillStyle = "#17231f";
  ctx.font = "500 18px 'Space Grotesk'";
  ctx.fillText(label, x, y - 10);
  ctx.strokeStyle = "rgba(23,35,31,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);
}

function drawQuestionGrid(ctx) {
  const layout = getSheetLayout();

  ctx.font = "600 18px 'IBM Plex Mono'";
  ctx.fillStyle = "#17231f";

  for (let i = 0; i < state.questionCount; i += 1) {
    const bubble = getBubblePosition(i, layout);
    const rowY = bubble.y;
    ctx.fillText(String(i + 1).padStart(2, "0"), bubble.colX - 52, rowY + 8);

    for (let j = 0; j < state.choiceCount; j += 1) {
      const cx = bubble.colX + (j * layout.choiceGap);
      const cy = rowY;
      drawBubble(ctx, cx, cy, layout.radius, LETTERS[j], state.answerKey[i] === LETTERS[j]);
    }
  }

  ctx.fillStyle = "#60706a";
  ctx.font = "400 16px 'IBM Plex Mono'";
  ctx.fillText(`Jumlah soal: ${state.questionCount}`, 110, SHEET_HEIGHT - 118);
  ctx.fillText(`Pilihan: ${LETTERS.slice(0, state.choiceCount).join("-")}`, 420, SHEET_HEIGHT - 118);
}

function drawBubble(ctx, cx, cy, radius, letter, highlighted = false) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = highlighted ? "#c46a2f" : "rgba(23,35,31,0.55)";
  ctx.lineWidth = highlighted ? 4 : 2;
  ctx.stroke();

  if (highlighted) {
    ctx.fillStyle = "rgba(196, 106, 47, 0.12)";
    ctx.fill();
  }

  ctx.fillStyle = "#17231f";
  ctx.font = "600 17px 'IBM Plex Mono'";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, cx, cy);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function getSheetLayout() {
  return {
    columns: state.questionCount > 30 ? 3 : 2,
    top: 560,
    left: 170,
    bottom: 1420,
    colGap: state.questionCount > 30 ? 340 : 470,
    rowGap: state.questionCount > 30 ? 42 : 54,
    choiceGap: state.choiceCount === 5 ? 46 : 56,
    radius: state.questionCount > 30 ? 17 : 20,
  };
}

function getBubblePosition(questionIndex, layout = getSheetLayout()) {
  const perColumn = Math.ceil(state.questionCount / layout.columns);
  const col = Math.floor(questionIndex / perColumn);
  const row = questionIndex % perColumn;
  return {
    col,
    row,
    colX: layout.left + (col * layout.colGap),
    y: layout.top + (row * layout.rowGap),
  };
}

async function onFileUpload(event) {
  const [file] = event.target.files || [];
  if (!file) return;
  const image = await loadImageFromFile(file);
  setPreviewImage(image);
}

function setPreviewImage(image) {
  state.previewImage = image;
  state.previewRotation = 0;
  drawPreviewImage();
  dom.analysisStatus.textContent = "Siap diproses";
}

function rotatePreview() {
  if (!state.previewImage) return;
  state.previewRotation = (state.previewRotation + 90) % 360;
  drawPreviewImage();
}

function drawPreviewImage() {
  const ctx = dom.previewCanvas.getContext("2d");
  const canvas = dom.previewCanvas;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!state.previewImage) {
    renderPreviewPlaceholder();
    return;
  }

  ctx.save();
  ctx.fillStyle = "#f0ede8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const angle = (state.previewRotation * Math.PI) / 180;
  const isQuarterTurn = state.previewRotation % 180 !== 0;
  const drawWidth = isQuarterTurn ? state.previewImage.height : state.previewImage.width;
  const drawHeight = isQuarterTurn ? state.previewImage.width : state.previewImage.height;
  const scale = Math.min(canvas.width / drawWidth, canvas.height / drawHeight);

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle);
  ctx.drawImage(
    state.previewImage,
    -state.previewImage.width * scale / 2,
    -state.previewImage.height * scale / 2,
    state.previewImage.width * scale,
    state.previewImage.height * scale,
  );
  ctx.restore();
}

function renderPreviewPlaceholder() {
  const ctx = dom.previewCanvas.getContext("2d");
  ctx.clearRect(0, 0, dom.previewCanvas.width, dom.previewCanvas.height);
  ctx.fillStyle = "#f0ede8";
  ctx.fillRect(0, 0, dom.previewCanvas.width, dom.previewCanvas.height);
  ctx.fillStyle = "#60706a";
  ctx.font = "600 26px 'Space Grotesk'";
  ctx.textAlign = "center";
  ctx.fillText("Preview scan akan muncul di sini", dom.previewCanvas.width / 2, dom.previewCanvas.height / 2);
  ctx.textAlign = "left";
}

function renderAnalysisPlaceholder() {
  const ctx = dom.analysisCanvas.getContext("2d");
  ctx.clearRect(0, 0, dom.analysisCanvas.width, dom.analysisCanvas.height);
  ctx.fillStyle = "#f0ede8";
  ctx.fillRect(0, 0, dom.analysisCanvas.width, dom.analysisCanvas.height);
  ctx.fillStyle = "#60706a";
  ctx.font = "600 26px 'Space Grotesk'";
  ctx.textAlign = "center";
  ctx.fillText("Overlay analisis bubble", dom.analysisCanvas.width / 2, dom.analysisCanvas.height / 2);
  ctx.textAlign = "left";
}

async function runScan() {
  syncStateFromControls();
  if (!state.previewImage) {
    alert("Upload atau ambil foto lembar jawaban terlebih dahulu.");
    return;
  }

  const normalized = normalizePreviewToSheet();
  if (!normalized) {
    alert("Marker hitam tidak terbaca. Coba foto yang lebih terang dan lurus.");
    return;
  }

  const results = analyzeSheet(normalized.canvas, normalized.markers);
  state.lastResults = results;
  state.scanMeta = normalized;
  renderAnalysisOverlay(normalized.canvas, results);
  renderResults(results);
}

function normalizePreviewToSheet() {
  const hidden = dom.hiddenCanvas;
  const ctx = hidden.getContext("2d", { willReadFrequently: true });
  ctx.clearRect(0, 0, hidden.width, hidden.height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, hidden.width, hidden.height);

  const angle = (state.previewRotation * Math.PI) / 180;
  const sourceWidth = state.previewImage.width;
  const sourceHeight = state.previewImage.height;
  const tempCanvas = document.createElement("canvas");
  const tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
  const isQuarterTurn = state.previewRotation % 180 !== 0;
  tempCanvas.width = isQuarterTurn ? sourceHeight : sourceWidth;
  tempCanvas.height = isQuarterTurn ? sourceWidth : sourceHeight;

  tempCtx.save();
  tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
  tempCtx.rotate(angle);
  tempCtx.drawImage(state.previewImage, -sourceWidth / 2, -sourceHeight / 2);
  tempCtx.restore();

  const markers = detectMarkers(tempCanvas);
  if (!markers) return null;

  const left = Math.max(0, Math.min(markers.topLeft.x, markers.bottomLeft.x) - 40);
  const top = Math.max(0, Math.min(markers.topLeft.y, markers.topRight.y) - 40);
  const right = Math.min(tempCanvas.width, Math.max(markers.topRight.x, markers.bottomRight.x) + MARKER_SIZE + 40);
  const bottom = Math.min(tempCanvas.height, Math.max(markers.bottomLeft.y, markers.bottomRight.y) + MARKER_SIZE + 40);

  ctx.drawImage(tempCanvas, left, top, right - left, bottom - top, 0, 0, hidden.width, hidden.height);
  return { canvas: hidden, markers };
}

function detectMarkers(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { width, height } = canvas;
  const quadrants = {
    topLeft: { x: 0, y: 0, w: Math.floor(width * 0.3), h: Math.floor(height * 0.3) },
    topRight: { x: Math.floor(width * 0.7), y: 0, w: Math.floor(width * 0.3), h: Math.floor(height * 0.3) },
    bottomLeft: { x: 0, y: Math.floor(height * 0.7), w: Math.floor(width * 0.3), h: Math.floor(height * 0.3) },
    bottomRight: { x: Math.floor(width * 0.7), y: Math.floor(height * 0.7), w: Math.floor(width * 0.3), h: Math.floor(height * 0.3) },
  };

  const found = {};
  for (const [key, quad] of Object.entries(quadrants)) {
    const imageData = ctx.getImageData(quad.x, quad.y, quad.w, quad.h);
    let best = null;

    for (let y = 0; y < quad.h - MARKER_SIZE; y += 6) {
      for (let x = 0; x < quad.w - MARKER_SIZE; x += 6) {
        const darkness = sampleDarkness(imageData, x, y, MARKER_SIZE);
        if (!best || darkness > best.darkness) {
          best = { darkness, x: quad.x + x, y: quad.y + y };
        }
      }
    }

    if (!best || best.darkness < 0.42) {
      return null;
    }
    found[key] = best;
  }

  return found;
}

function sampleDarkness(imageData, startX, startY, size) {
  const { data, width } = imageData;
  let sum = 0;
  let count = 0;

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const index = ((startY + y) * width + (startX + x)) * 4;
      const brightness = (data[index] + data[index + 1] + data[index + 2]) / (255 * 3);
      sum += 1 - brightness;
      count += 1;
    }
  }

  return sum / count;
}

function analyzeSheet(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const layout = getSheetLayout();
  const threshold = Number(dom.detectionThreshold.value);
  const results = [];

  for (let i = 0; i < state.questionCount; i += 1) {
    const bubble = getBubblePosition(i, layout);
    const fillLevels = [];
    let strongest = { letter: null, fill: 0 };

    for (let j = 0; j < state.choiceCount; j += 1) {
      const cx = bubble.colX + (j * layout.choiceGap);
      const fill = measureBubbleFill(ctx, cx, bubble.y, layout.radius + 4);
      const letter = LETTERS[j];
      fillLevels.push({ letter, fill });
      if (fill > strongest.fill) strongest = { letter, fill };
    }

    const marked = fillLevels.filter((item) => item.fill >= threshold);
    let detected = null;
    let status = "Kosong";

    if (marked.length === 1) {
      detected = marked[0].letter;
      status = detected === state.answerKey[i] ? "Benar" : "Salah";
    } else if (marked.length > 1) {
      detected = "Ganda";
      status = "Salah";
    } else if (strongest.fill > threshold * 0.82) {
      detected = strongest.letter;
      status = strongest.letter === state.answerKey[i] ? "Benar" : "Salah";
    }

    results.push({
      number: i + 1,
      key: state.answerKey[i] || "-",
      detected: detected || "-",
      status,
      fillLevels,
    });
  }

  return results;
}

function measureBubbleFill(ctx, cx, cy, radius) {
  const size = radius * 2;
  const x = Math.round(cx - radius);
  const y = Math.round(cy - radius);
  const imageData = ctx.getImageData(x, y, size, size);
  const { data, width, height } = imageData;
  let dark = 0;
  let total = 0;

  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      const dx = px - radius;
      const dy = py - radius;
      if ((dx * dx) + (dy * dy) > radius * radius) continue;
      const index = (py * width + px) * 4;
      const brightness = (data[index] + data[index + 1] + data[index + 2]) / (255 * 3);
      if (brightness < 0.62) dark += 1;
      total += 1;
    }
  }

  return total ? dark / total : 0;
}

function renderAnalysisOverlay(canvas, results) {
  const ctx = dom.analysisCanvas.getContext("2d");
  ctx.clearRect(0, 0, dom.analysisCanvas.width, dom.analysisCanvas.height);
  ctx.drawImage(canvas, 0, 0, dom.analysisCanvas.width, dom.analysisCanvas.height);

  const scaleX = dom.analysisCanvas.width / SHEET_WIDTH;
  const scaleY = dom.analysisCanvas.height / SHEET_HEIGHT;
  const layout = getSheetLayout();

  results.forEach((result, index) => {
    const bubble = getBubblePosition(index, layout);

    result.fillLevels.forEach((fillInfo, choiceIndex) => {
      const cx = (bubble.colX + (choiceIndex * layout.choiceGap)) * scaleX;
      const cy = bubble.y * scaleY;
      const radius = layout.radius * scaleX;
      const isDetected = result.detected === fillInfo.letter;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.lineWidth = isDetected ? 4 : 2;
      ctx.strokeStyle = isDetected
        ? (result.status === "Benar" ? "#1f8f58" : "#d15e39")
        : "rgba(23,35,31,0.28)";
      ctx.stroke();
    });
  });

  dom.analysisStatus.textContent = "Scan selesai";
}

function renderResults(results) {
  const correct = results.filter((row) => row.status === "Benar").length;
  const incorrect = results.length ? results.length - correct : 0;
  const score = results.length ? ((correct / results.length) * state.maxScore) : 0;

  dom.scoreValue.textContent = score.toFixed(1);
  dom.correctCount.textContent = String(correct);
  dom.incorrectCount.textContent = String(incorrect);
  dom.scanSummary.textContent = results.length
    ? `${dom.studentName.value || "Siswa"} - ${correct}/${results.length}`
    : "Menunggu scan";

  dom.resultsTableBody.innerHTML = "";

  if (!results.length) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="4">Belum ada hasil scan.</td>';
    dom.resultsTableBody.appendChild(row);
    return;
  }

  results.forEach((result) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${result.number}</td>
      <td>${result.key}</td>
      <td>${result.detected}</td>
      <td><span class="result-badge ${result.status === "Benar" ? "correct" : "incorrect"}">${result.status}</span></td>
    `;
    dom.resultsTableBody.appendChild(row);
  });
}

function exportCsv() {
  if (!state.lastResults.length) {
    alert("Belum ada hasil scan yang bisa diexport.");
    return;
  }

  const header = ["Nama", "ID", "No", "Kunci", "Terdeteksi", "Status"];
  const lines = [header.join(",")];
  state.lastResults.forEach((row) => {
    lines.push([
      csvCell(dom.studentName.value || "-"),
      csvCell(dom.studentId.value || "-"),
      row.number,
      row.key,
      row.detected,
      row.status,
    ].join(","));
  });

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hasil-scanjawab.csv";
  link.click();
  URL.revokeObjectURL(url);
}

async function startCamera() {
  try {
    stopCamera();
    state.cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    dom.cameraFeed.srcObject = state.cameraStream;
  } catch (error) {
    alert("Kamera tidak tersedia atau izin belum diberikan.");
    console.error(error);
  }
}

function stopCamera() {
  if (!state.cameraStream) return;
  state.cameraStream.getTracks().forEach((track) => track.stop());
  state.cameraStream = null;
}

async function captureCameraFrame() {
  if (!dom.cameraFeed.srcObject) {
    await startCamera();
    if (!dom.cameraFeed.srcObject) return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = dom.cameraFeed.videoWidth || 1280;
  canvas.height = dom.cameraFeed.videoHeight || 960;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(dom.cameraFeed, 0, 0, canvas.width, canvas.height);
  const image = await loadImageFromDataUrl(canvas.toDataURL("image/jpeg", 0.95));
  setPreviewImage(image);
}

function loadDemo() {
  dom.examTitle.value = "Try Out Matematika";
  dom.questionCount.value = "20";
  dom.choiceCount.value = "5";
  dom.maxScore.value = "100";
  dom.studentName.value = "Budi Santoso";
  dom.studentId.value = "240018";
  syncStateFromControls();
  state.answerKey = Array.from({ length: state.questionCount }, (_, index) => LETTERS[(index + 1) % state.choiceCount]);
  persistState();
  buildAnswerKeyUI();
  drawSheet();

  const demoCanvas = document.createElement("canvas");
  demoCanvas.width = SHEET_WIDTH;
  demoCanvas.height = SHEET_HEIGHT;
  const demoCtx = demoCanvas.getContext("2d");
  demoCtx.drawImage(dom.sheetCanvas, 0, 0);

  const layout = getSheetLayout();
  state.answerKey.forEach((answer, index) => {
    const choiceIndex = LETTERS.indexOf(answer);
    const bubble = getBubblePosition(index, layout);
    const cx = bubble.colX + (choiceIndex * layout.choiceGap);
    const cy = bubble.y;
    demoCtx.fillStyle = "rgba(20,20,20,0.92)";
    demoCtx.beginPath();
    demoCtx.arc(cx, cy, layout.radius - 4, 0, Math.PI * 2);
    demoCtx.fill();
  });

  loadImageFromDataUrl(demoCanvas.toDataURL("image/png")).then(setPreviewImage);
}

function csvCell(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => loadImageFromDataUrl(reader.result).then(resolve).catch(reject);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImageFromDataUrl(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

function persistState() {
  const payload = {
    examTitle: state.examTitle,
    questionCount: state.questionCount,
    choiceCount: state.choiceCount,
    maxScore: state.maxScore,
    answerKey: state.answerKey,
    studentName: dom.studentName?.value || "",
    studentId: dom.studentId?.value || "",
    detectionThreshold: dom.detectionThreshold?.value || "0.58",
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function restoreState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    dom.examTitle.value = saved.examTitle || dom.examTitle.value;
    dom.questionCount.value = saved.questionCount || dom.questionCount.value;
    dom.choiceCount.value = saved.choiceCount || dom.choiceCount.value;
    dom.maxScore.value = saved.maxScore || dom.maxScore.value;
    dom.studentName.value = saved.studentName || "";
    dom.studentId.value = saved.studentId || "";
    dom.detectionThreshold.value = saved.detectionThreshold || dom.detectionThreshold.value;
    dom.thresholdValue.textContent = `${Math.round(Number(dom.detectionThreshold.value) * 100)}%`;
    if (Array.isArray(saved.answerKey)) {
      state.answerKey = saved.answerKey;
    }
  } catch (error) {
    console.warn("Gagal memulihkan konfigurasi lokal", error);
  }
}

init();
