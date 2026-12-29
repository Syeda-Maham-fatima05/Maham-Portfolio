/* Dynamic Graphic Design Pictures & Videos Loader (Supabase JS Client) */
(async function () {
    const cfg = window.SUPABASE_CONFIG;
    const mode = window.GALLERY_MODE; // "picture" | "video"
    if (!cfg || !cfg.url || !cfg.anonKey || !window.supabase || !mode) return;

    function esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function safeUrl(url) {
        const v = String(url || "").trim();
        if (v.startsWith("https://") || v.startsWith("http://") || v.startsWith("/")) return v;
        return "#";
    }

    function toDrivePreview(url) {
        const m = String(url || "").match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
        return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
    }

    try {
        const client = window.supabase.createClient(cfg.url, cfg.anonKey, {
            auth: { persistSession: false, autoRefreshToken: false }
        });

        const { data, error } = await client
            .from("graphic_design_items")
            .select("*")
            .eq("is_published", true)
            .eq("media_type", mode)
            .order("display_order", { ascending: true });

        if (error || !Array.isArray(data) || !data.length) return;

        if (mode === "picture") {
            const container = document.getElementById("dynamic-pictures-root");
            if (!container) return;

            const categoryMeta = [
                { key: "logo", title: "🎯 Logos" },
                { key: "emote", title: "😎 Emotes" },
                { key: "poster", title: "🖼️ Posters" },
                { key: "banner", title: "🏳️ Banners" },
                { key: "other", title: "✨ Other Designs" }
            ];

            const html = categoryMeta.map(cat => {
                const items = data.filter(i => i.category === cat.key && i.media_url);
                if (!items.length) return "";
                return `
                    <div class="project-category-box" data-aos="fade-up" data-aos-duration="700">
                        <div class="category-heading">
                            <h3>${cat.title}</h3>
                        </div>
                        <div class="row g-3">
                            ${items.map(item => `
                                <div class="col-6 col-md-4 col-lg-3">
                                    <a href="${esc(safeUrl(item.media_url))}" data-lightbox="${esc(cat.key)}" data-title="${esc(item.title)}" class="d-block">
                                        <div class="gallery-card">
                                            <img src="${esc(safeUrl(item.media_url))}" alt="${esc(item.title || cat.key)}">
                                            <div class="gallery-overlay"><div class="gallery-overlay-text">View</div></div>
                                        </div>
                                    </a>
                                </div>
                            `).join("")}
                        </div>
                    </div>`;
            }).join("");

            if (html.trim()) container.innerHTML = html;
        } else if (mode === "video") {
            const grid = document.getElementById("dynamic-videos-grid");
            if (!grid) return;

            grid.innerHTML = data.filter(i => i.media_url).map(item => {
                const url = safeUrl(item.media_url);
                const driveEmbed = toDrivePreview(url);
                return `
                    <div class="col-md-6">
                        <div class="aurora-video-card">
                            ${driveEmbed
                                ? `<iframe src="${esc(driveEmbed)}" allow="autoplay; encrypted-media" allowfullscreen style="width:100%;height:320px;border:0;display:block;"></iframe>`
                                : `<video controls preload="metadata">
                                       <source src="${esc(url)}">
                                   </video>`}
                        </div>
                        ${item.title ? `<div class="mt-2 px-1 fw-semibold small" style="color:var(--plum-mid);">${esc(item.title)}</div>` : ""}
                    </div>`;
            }).join("");
        }
    } catch (err) {
        console.warn("Dynamic gallery sync fell back to static defaults:", err);
    }
})();
