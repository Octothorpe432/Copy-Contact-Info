chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.target !== "offscreen" || msg.type !== "bct-copy" || typeof msg.text !== "string") return;
  const ta = document.getElementById("t");
  ta.value = msg.text;
  ta.select();
  document.execCommand("copy");
  ta.value = "";
});
