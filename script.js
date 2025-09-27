const API_KEY = "9c855024-4e55-4756-bf81-a37bcae33004";

let localStream;
let room;
let username = "ユーザー";
let micEnabled = true, camEnabled = true;
let isSharing = false;
let displayStream;

// UI
const videos = document.getElementById("videos");
const chatLog = document.getElementById("chatLog");
const chatInput = document.getElementById("chat-input");
const chatSend = document.getElementById("chat-send");
const muteBtn = document.getElementById("muteBtn");
const cameraBtn = document.getElementById("cameraBtn");
const shareBtn = document.getElementById("shareBtn");
const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const usernameInput = document.getElementById("usernameInput");
const micSelect = document.getElementById("micSelect");
const cameraSelect = document.getElementById("cameraSelect");
const settingsSave = document.getElementById("settingsSave");
const settingsCancel = document.getElementById("settingsCancel");

// 初期化
async function init() {
  localStream = await navigator.mediaDevices.getUserMedia({ video:true, audio:true });
  addVideo(localStream, "自分", "local");

  const context = await SkyWayRoomContext.create(API_KEY);
  room = await context.joinRoom("my-room", { type: "sfu", stream: localStream });

  // 他メンバー参加
  room.on("member:joined", member => {
    member.on("stream:added", stream => {
      addVideo(stream, member.name || member.id, member.id);
    });
  });

  room.on("member:left", member => {
    const el = document.getElementById(`video-${member.id}`);
    if (el) el.remove();
  });

  // チャット
  room.on("data", ({ src, data }) => {
    appendMessage(data.name, data.text);
  });
}

// ビデオ追加
function addVideo(stream, label, id) {
  if (document.getElementById(`video-${id}`)) return;
  const wrapper = document.createElement("div");
  wrapper.className = "video-wrapper";
  wrapper.id = `video-${id}`;
  const video = document.createElement("video");
  video.srcObject = stream;
  video.autoplay = true;
  video.playsInline = true;
  const lbl = document.createElement("div");
  lbl.className = "label";
  lbl.textContent = label;
  wrapper.appendChild(video);
  wrapper.appendChild(lbl);
  videos.appendChild(wrapper);
}

// チャット送信
chatSend.onclick = () => {
  const text = chatInput.value.trim();
  if (!text || !room) return;
  const data = { name: username, text };
  room.send(data);
  appendMessage(username, text);
  chatInput.value = "";
};

function appendMessage(name, text) {
  const div = document.createElement("div");
  div.textContent = `${name}: ${text}`;
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
}

// マイク・カメラ切替
function updateButtonUI() {
  muteBtn.textContent = micEnabled ? "マイクON" : "マイクOFF";
  cameraBtn.textContent = camEnabled ? "カメラON" : "カメラOFF";
}

muteBtn.onclick = () => {
  micEnabled = !micEnabled;
  localStream.getAudioTracks().forEach(t => t.enabled = micEnabled);
  updateButtonUI();
};

cameraBtn.onclick = () => {
  camEnabled = !camEnabled;
  localStream.getVideoTracks().forEach(t => t.enabled = camEnabled);
  updateButtonUI();
};

updateButtonUI();

// 画面共有
shareBtn.onclick = async () => {
  if (!isSharing) {
    displayStream = await navigator.mediaDevices.getDisplayMedia({ video:true });
    const videoTrack = displayStream.getVideoTracks()[0];
    await room.updateStream(new MediaStream([videoTrack, ...localStream.getAudioTracks()]));
    document.getElementById("video-local").querySelector("video").srcObject = displayStream;
    isSharing = true;
    videoTrack.onended = async () => {
      await room.updateStream(localStream);
      document.getElementById("video-local").querySelector("video").srcObject = localStream;
      isSharing = false;
    };
  }
};

// 設定モーダル
settingsBtn.onclick = async () => {
  usernameInput.value = username;
  settingsModal.style.display = "flex";
  await loadDevices();
};

settingsCancel.onclick = () => settingsModal.style.display = "none";

settingsSave.onclick = async () => {
  username = usernameInput.value || "ユーザー";
  document.getElementById("usernameDisplay").textContent = username;

  // デバイス切替
  const newAudio = micSelect.value;
  const newVideo = cameraSelect.value;
  const newStream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: { exact: newAudio } },
    video: { deviceId: { exact: newVideo } }
  });
  await room.updateStream(newStream);
  document.getElementById("video-local").querySelector("video").srcObject = newStream;
  localStream = newStream;

  settingsModal.style.display = "none";
};

// デバイス一覧
async function loadDevices() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  micSelect.innerHTML = "";
  cameraSelect.innerHTML = "";
  devices.forEach(d => {
    const opt = document.createElement("option");
    opt.value = d.deviceId;
    opt.text = d.label || d.kind;
    if (d.kind === "audioinput") micSelect.appendChild(opt);
    if (d.kind === "videoinput") cameraSelect.appendChild(opt);
  });
}

init();
