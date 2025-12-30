(() => {
  function scrapeArticle() {
    // Try to find main article container (common selectors for Vietnamese news)
    let article = document.querySelector(
      "article, .article, .article-content, .content-detail, .detail-content, .cms-body, .article__body, .sidebar-1"
    );

    // Fallback to body if no article tag
    const contentElement = article || document.body;

    // Extract clean text
    let text = contentElement.innerText || contentElement.textContent || "";

    // Remove common boilerplate/noise
    const unwanted = [
      "(Ảnh: PV)",
      "(PLVN)",
      "GMT+7",
      "Báo Pháp luật VN",
      "Báo Pháp Luật Việt Nam",
      "Theo",
      "Nguồn:",
      "Copyright",
      "©",
    ];
    unwanted.forEach((phrase) => {
      text = text.replaceAll(phrase, "").trim();
    });

    // Collect images + captions
    let images = [];

    // Strategy 1: Look for <figure> with <figcaption>
    const figures = document.querySelectorAll("figure");
    for (const fig of figures) {
      const img = fig.querySelector("img");
      const figcaption = fig.querySelector("figcaption");
      if (img && figcaption) {
        const src =
          img.src ||
          img.getAttribute("data-src") ||
          img.getAttribute("data-original");
        if (
          src &&
          src.startsWith("http") &&
          !src.toLowerCase().includes("logo")
        ) {
          images.push({
            src: src,
            caption:
              figcaption.innerText.trim() || "Ảnh minh họa vụ việc pháp lý",
          });
        }
      }
      if (images.length >= 2) break;
    }

    // Strategy 2: Fallback to other common patterns (div.image + span.caption)
    if (images.length < 2) {
      const imageContainers = document.querySelectorAll(
        ".image, .photo, .figure"
      );
      for (const container of imageContainers) {
        const img = container.querySelector("img");
        const captionEl = container.querySelector(
          ".caption, .desc, figcaption, span"
        );
        if (img) {
          const src = img.src || img.getAttribute("data-src");
          if (
            src &&
            src.startsWith("http") &&
            !src.toLowerCase().includes("logo")
          ) {
            const caption = captionEl
              ? captionEl.innerText.trim()
              : img.alt?.trim() || "Ảnh minh họa";
            if (caption.length > 8) {
              // avoid junk
              images.push({ src, caption });
            }
          }
        }
        if (images.length >= 2) break;
      }
    }

    // Strategy 3: Last resort – good alt text
    if (images.length === 0) {
      const imgs = document.querySelectorAll("img");
      for (const img of imgs) {
        const src = img.src || img.getAttribute("data-src");
        const alt = img.alt?.trim();
        if (
          src &&
          src.startsWith("http") &&
          alt &&
          alt.length > 15 &&
          !alt.toLowerCase().includes("minh họa")
        ) {
          images.push({ src, caption: alt });
        }
        if (images.length >= 2) break;
      }
    }

    // Final fallback if still no images
    if (images.length === 0) {
      images = []; // empty array – popup will handle gracefully
    }

    return {
      text: text.trim(),
      images: images.slice(0, 2), // max 2
      url: window.location.href,
      hasArticle: !!article,
    };
  }

  // Listen for message from popup
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "SCRAPE_ARTICLE") {
      const result = scrapeArticle();
      sendResponse(result);
    }
    return true; // keep channel open for async response
  });
})();
