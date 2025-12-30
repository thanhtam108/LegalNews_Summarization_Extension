document.getElementById("summarize").onclick = async () => {
  const btn = document.getElementById("summarize");
  const loader = document.getElementById("loader");
  const summaryBox = document.getElementById("summary-container");
  const warningBox = document.getElementById("warning");
  const imgBox = document.getElementById("images-container");

  btn.disabled = true;
  loader.style.display = "block";
  summaryBox.innerHTML = "<i>Đang xử lý nội dung...</i>";
  imgBox.innerHTML = "";
  warningBox.style.display = "none";

  // 1. Get current tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const hostname = new URL(tab.url).hostname;

  const allowedSites = [
    "baophapluat.vn",
    "nld.com.vn",
    "plo.vn",
    "laodong.vn",
    "dantri.com.vn",
  ];

  if (!allowedSites.some((site) => hostname.includes(site))) {
    warningBox.innerHTML =
      "Trang này không thuộc nguồn báo pháp luật quen thuộc. Kết quả có thể kém chính xác.";
    warningBox.style.display = "block";
  }

  // 2. Execute content script to scrape article + images + captions
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content_script.js"],
  });

  const article = await chrome.tabs.sendMessage(tab.id, {
    action: "SCRAPE_ARTICLE",
  });

  if (!article || !article.text) {
    summaryBox.innerHTML = "Không thể đọc được nội dung bài viết.";
    loader.style.display = "none";
    btn.disabled = false;
    return;
  }

  if (!article.hasArticle) {
    warningBox.innerHTML = "Trang này không phải là trang báo hợp lệ.";
    warningBox.style.display = "block";
    summaryBox.innerHTML = "Không tìm thấy nội dung bài báo để tóm tắt.";
    loader.style.display = "none";
    btn.disabled = false;
    return;
  }

  // 3. Display images + real captions
  if (article.images && article.images.length > 0) {
    imgBox.innerHTML = article.images
      .map(
        (item) => `
        <div style="margin: 12px 0; text-align: center;">
          <img src="${
            item.src
          }" style="max-width: 100%; height: auto; border-radius: 8px;" />
          <p style="margin: 8px 0 0; font-style: italic; color: #444;">
            ${item.caption || "Ảnh minh họa"}
          </p>
        </div>
      `
      )
      .join("");
  }

  // 4. Send to backend for text summary
  const response = await fetch("http://localhost:8000/summarize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: article.text,
      url: article.url,
    }),
  });

  const data = await response.json();

  summaryBox.innerHTML = `
    <div style="background: #f0f8ff; padding: 15px; border-radius: 8px;">
      <strong style="color: #0066cc;">Tóm tắt:</strong><br>
      ${data.summary}
    </div>
  `;

  loader.style.display = "none";
  btn.disabled = false;
  btn.textContent = "Tóm tắt lại";
};
