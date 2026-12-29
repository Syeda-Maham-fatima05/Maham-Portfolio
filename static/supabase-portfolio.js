/* Dynamic Public Portfolio Hydrator (Official Supabase JS Client)
 *
 * - Reads ONLY public Supabase URL & anon key injected from Flask template.
 * - All queries are read-only and strictly governed by PostgreSQL RLS.
 * - Gracefully preserves existing fallback content if Supabase is not configured
 *   or temporarily unreachable.
 * - Safely escapes all dynamic content to prevent XSS.
 */
(async function () {
    const cfg = window.SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey || !window.supabase) {
        return;
    }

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
        if (v.startsWith("https://") || v.startsWith("http://") || v.startsWith("/") || v.startsWith("#") || v.startsWith("mailto:")) {
            return v;
        }
        return "#";
    }

    let client;
    try {
        client = window.supabase.createClient(cfg.url, cfg.anonKey, {
            auth: { persistSession: false, autoRefreshToken: false }
        });
    } catch (err) {
        console.warn("Supabase init skipped:", err);
        return;
    }

    try {
        const [
            profRes,
            socialRes,
            projRes,
            imgRes,
            skillRes,
            eduRes,
            expRes,
            achRes,
            docRes,
            secRes
        ] = await Promise.allSettled([
            client.from("profiles").select("*").order("created_at", { ascending: true }).limit(1),
            client.from("social_links").select("*").eq("is_published", true).order("display_order", { ascending: true }),
            client.from("projects").select("*").eq("status", "published").order("display_order", { ascending: true }),
            client.from("project_images").select("*").order("display_order", { ascending: true }),
            client.from("skills").select("*").eq("is_published", true).order("display_order", { ascending: true }),
            client.from("education").select("*").eq("is_published", true).order("display_order", { ascending: true }),
            client.from("experience").select("*").eq("is_published", true).order("display_order", { ascending: true }),
            client.from("achievements").select("*").eq("is_published", true).order("display_order", { ascending: true }),
            client.from("documents").select("*").eq("is_public", true).order("display_order", { ascending: true }),
            client.from("project_sections").select("*").order("display_order", { ascending: true })
        ]);

        const rows = (res) => (res.status === "fulfilled" && !res.value.error && Array.isArray(res.value.data)) ? res.value.data : null;

        // 1. PROFILE
        const profiles = rows(profRes);
        if (profiles && profiles.length) {
            const p = profiles[0];
            const brand = document.querySelector("#mainNav .aurora-brand span");
            if (brand && p.brand_name) brand.textContent = p.brand_name;

            const heroName = document.getElementById("hero-name");
            if (heroName && p.full_name) {
                heroName.textContent = p.full_name.toLowerCase();
            }

            if (p.headline) {
                const typingEl = document.getElementById("typing-text");
                if (typingEl && typingEl.getAttribute("aria-label") !== p.headline) {
                    typingEl.setAttribute("aria-label", p.headline);
                    typingEl.textContent = p.headline;
                    window.__PORTFOLIO_HEADLINE = p.headline;
                }
            }
            const heroCard = document.querySelector("#home .hero-glass-card");
            if (heroCard && (p.intro_primary || p.intro_secondary)) {
                heroCard.innerHTML =
                    (p.intro_primary ? `<p class="lead mb-2">${esc(p.intro_primary)}</p>` : "") +
                    (p.intro_secondary ? `<p class="mb-0">${esc(p.intro_secondary)}</p>` : "");
            }
            const portrait = document.querySelector("#home .hero-portrait-frame img");
            if (portrait && p.portrait_url) {
                portrait.src = safeUrl(p.portrait_url);
                if (p.full_name) portrait.alt = p.full_name;
            }
            const aboutHeading = document.querySelector("#about .section-header-banner h2");
            if (aboutHeading && p.full_name) aboutHeading.textContent = p.full_name;
            const aboutSub = document.querySelector("#about .section-header-banner p.lead");
            if (aboutSub && p.subheadline) aboutSub.textContent = p.subheadline;
            const cvBtn = document.querySelector("#about .section-header-banner a");
            if (cvBtn && p.cv_url) {
                cvBtn.href = safeUrl(p.cv_url);
                if (p.cv_title) cvBtn.textContent = p.cv_title;
            }
            const emailPill = document.querySelector("#contact .contact-email-pill");
            if (emailPill && p.email) {
                emailPill.href = `mailto:${encodeURIComponent(p.email)}`;
                emailPill.textContent = `📧 ${p.email}`;
            }
            const contactTitle = document.querySelector("#contact .contact-card h2");
            if (contactTitle && p.contact_heading) contactTitle.textContent = p.contact_heading;
            const contactSub = document.querySelector("#contact .contact-subtitle");
            if (contactSub && p.contact_tagline) contactSub.textContent = p.contact_tagline;
        }

        // 2. SOCIAL LINKS
        const socials = rows(socialRes);
        if (socials && socials.length) {
            const pillRow = document.querySelector("#contact .social-pill-row");
            if (pillRow) {
                pillRow.innerHTML = socials.map(s =>
                    `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener" class="social-pill">${esc(s.icon || "🔗")} ${esc(s.label)}</a>`
                ).join("");
            }
        }

        // 3. EDUCATION
        const education = rows(eduRes);
        if (education && education.length) {
            const timeline = document.querySelector("#about .aurora-timeline");
            if (timeline) {
                timeline.innerHTML = education.map(e => `
                    <div class="aurora-timeline-item">
                        <h5>${esc(e.institution)}</h5>
                        <span class="timeline-date">${esc(e.start_date)}${e.end_date ? ` - ${esc(e.end_date)}` : ""}</span>
                        <p class="timeline-degree">${esc(e.degree)}</p>
                        ${e.grade ? `<p class="timeline-grade">${esc(e.grade)}</p>` : ""}
                        ${e.description ? `<p class="timeline-grade mt-1">${esc(e.description)}</p>` : ""}
                    </div>
                `).join("");
            }
        }

        // 4. SKILLS
        const skills = rows(skillRes);
        if (skills && skills.length) {
            const container = document.getElementById("skills-container");
            if (container) {
                container.innerHTML = skills.map(s => {
                    const pct = Math.max(0, Math.min(100, Number(s.proficiency || 0)));
                    const outOf10 = Math.round(pct / 10);
                    return `
                        <div class="skill-item">
                            <p class="skill-label">${esc(s.icon || "✨")} ${esc(s.name)} (${outOf10}/10)</p>
                            <div class="progress aurora-progress">
                                <div class="progress-bar" data-target="${pct}" style="width:${pct}%"></div>
                            </div>
                        </div>`;
                }).join("");
            }
        }

        // 4b. PROJECT SECTION DESCRIPTIONS
        const sections = rows(secRes);
        if (sections && sections.length) {
            sections.forEach(sec => {
                const el = document.getElementById(`desc-${sec.section_key}`);
                if (el && typeof sec.description === "string") {
                    el.textContent = sec.description;
                    el.classList.toggle("d-none", !sec.description.trim());
                }
            });
        }

        // 5. PROJECTS + GALLERY IMAGES
        const projects = rows(projRes);
        const gallery = rows(imgRes) || [];
        if (projects && projects.length) {
            const featuredList = projects.filter(p => p.category === "highlighted");
            const highlightedWrap = document.getElementById("highlighted-projects-list");
            if (highlightedWrap && featuredList.length) {
                highlightedWrap.innerHTML = featuredList.map(featured => {
                    const fImgs = gallery.filter(g => g.project_id === featured.id);
                    const mainImg = featured.thumbnail_url || (fImgs[0] && fImgs[0].image_url) || "";
                    const btns = [];
                    if (featured.github_url) {
                        btns.push(`<a href="${esc(safeUrl(featured.github_url))}" target="_blank" rel="noopener" class="highlighted-link-btn highlighted-link-github"><span>GitHub</span><span aria-hidden="true">&rarr;</span></a>`);
                    }
                    if (featured.demo_video_url) {
                        btns.push(`<a href="${esc(safeUrl(featured.demo_video_url))}" target="_blank" rel="noopener" class="highlighted-link-btn highlighted-link-video"><span>Demo Video</span><span aria-hidden="true">&rarr;</span></a>`);
                    }
                    if (featured.demo_pictures_url) {
                        btns.push(`<a href="${esc(safeUrl(featured.demo_pictures_url))}" target="_blank" rel="noopener" class="highlighted-link-btn highlighted-link-pictures"><span>Demo Pictures</span><span aria-hidden="true">&rarr;</span></a>`);
                    }
                    if (featured.pdf_url) {
                        btns.push(`<a href="${esc(safeUrl(featured.pdf_url))}" target="_blank" rel="noopener" class="highlighted-link-btn highlighted-link-pictures"><span>View PDF</span><span aria-hidden="true">&rarr;</span></a>`);
                    }
                    if (featured.live_demo_url) {
                        btns.push(`<a href="${esc(safeUrl(featured.live_demo_url))}" target="_blank" rel="noopener" class="highlighted-link-btn highlighted-link-pictures"><span>Live Demo</span><span aria-hidden="true">&rarr;</span></a>`);
                    }

                    return `
                        <div class="row align-items-center g-4 highlighted-project-item">
                            <div class="col-lg-5">
                                ${mainImg ? `
                                    <div class="highlighted-project-media p-2">
                                        <img src="${esc(safeUrl(mainImg))}"
                                             ${featured.thumbnail_filter ? `style="filter: ${esc(featured.thumbnail_filter)};"` : ""}
                                             alt="${esc(featured.title)}">
                                    </div>` : `
                                    <div class="highlighted-project-media">
                                        <span class="highlighted-media-caption">${esc(featured.title)}</span>
                                    </div>`}
                            </div>
                            <div class="col-lg-7">
                                ${featured.project_type ? `<span class="project-type-badge">${esc(featured.project_type)}</span>` : ""}
                                <h4 class="highlighted-project-title">${esc(featured.title)}</h4>
                                <p class="highlighted-project-desc">${esc(featured.description || "")}</p>
                                ${btns.length ? `<div class="highlighted-actions">${btns.join("")}</div>` : ""}
                            </div>
                        </div>`;
                }).join("");
            }

            const renderCards = (items, defaultLabel) => items.map(p => {
                const links = [];
                if (p.github_url) {
                    links.push({ url: p.github_url, label: (p.action_label && p.action_label !== "View PDF") ? p.action_label : "GitHub" });
                }
                if (p.pdf_url) {
                    links.push({ url: p.pdf_url, label: (!p.github_url && p.action_label && p.action_label !== "GitHub") ? p.action_label : "View PDF" });
                }
                if (p.demo_video_url) {
                    links.push({ url: p.demo_video_url, label: "Demo Video" });
                }
                if (p.demo_pictures_url) {
                    links.push({ url: p.demo_pictures_url, label: "Pictures" });
                }
                if (p.live_demo_url) {
                    links.push({ url: p.live_demo_url, label: "Live Demo" });
                }

                return `
                    <div class="aurora-project-card">
                        <div class="aurora-project-thumb">
                            <img src="${esc(safeUrl(p.thumbnail_url || "/static/projects/dbms.png"))}"
                                ${p.thumbnail_filter ? `style="filter: ${esc(p.thumbnail_filter)};"` : ""}
                                alt="${esc(p.title)}">
                        </div>
                        <div class="aurora-project-body">
                            ${p.project_type ? `<span class="project-type-badge">${esc(p.project_type)}</span>` : ""}
                            <h5>${esc(p.title)}</h5>
                            <p>${esc(p.description)}</p>
                            ${links.length ? `
                                <div class="project-card-actions">
                                    ${links.map(l => `
                                        <a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener" class="aurora-card-action">
                                            <span>${esc(l.label)}</span>
                                            <span class="btn-arrow-circle" aria-hidden="true">&rarr;</span>
                                        </a>`).join("")}
                                </div>` : ""}
                        </div>
                    </div>`;
            }).join("");

            const sw = projects.filter(p => p.category === "software");
            const swEl = document.getElementById("software-scroll");
            if (swEl && sw.length) swEl.innerHTML = renderCards(sw, "GitHub");

            const hw = projects.filter(p => p.category === "hardware");
            const hwEl = document.getElementById("hardware-scroll");
            if (hwEl && hw.length) hwEl.innerHTML = renderCards(hw, "View PDF");

            if (typeof window.refreshProjectCarousels === "function") {
                window.refreshProjectCarousels();
            }
        }

        // 6. EXPERIENCE (shown automatically when published records exist)
        const isImageUrl = (url) => /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(String(url || ""));
        const exp = rows(expRes);
        const expSection = document.getElementById("dynamic-experience");
        const expList = document.getElementById("dynamic-experience-list");
        if (expSection && expList && exp && exp.length) {
            expList.innerHTML = exp.map(x => {
                const certUrl = x.certificate_url || "";
                const hasImg = certUrl && isImageUrl(certUrl);
                return `
                <div class="col-md-6">
                    <div class="about-card d-flex flex-column">
                        <span class="timeline-date mb-2 align-self-start">${esc(x.start_date)}${x.end_date ? ` - ${esc(x.end_date)}` : ""}</span>
                        <h5 class="serif-heading mb-1">${esc(x.title)}</h5>
                        <p class="timeline-degree mb-2">${esc(x.organization)}</p>
                        ${x.description ? `<p class="timeline-grade mb-0">${esc(x.description)}</p>` : ""}
                        ${hasImg ? `
                            <a href="${esc(safeUrl(certUrl))}" target="_blank" rel="noopener" class="experience-cert-preview">
                                <img src="${esc(safeUrl(certUrl))}" alt="${esc(x.title)} certificate">
                            </a>` : ""}
                        ${certUrl ? `
                            <div class="mt-auto pt-3">
                                <a href="${esc(safeUrl(certUrl))}" target="_blank" rel="noopener" class="aurora-card-action">
                                    <span>View Certificate</span>
                                    <span class="btn-arrow-circle" aria-hidden="true">&rarr;</span>
                                </a>
                            </div>` : ""}
                    </div>
                </div>`;
            }).join("");
            expSection.classList.remove("d-none");
        }

        // 7. ACHIEVEMENTS (dedicated standalone section below Projects)
        const ach = rows(achRes);
        const achRow = document.getElementById("achievements-scroll");
        if (achRow && ach && ach.length) {
            const iconMap = {
                certification: "📜",
                award: "🥇",
                achievement: "🏆"
            };

            achRow.innerHTML = ach.map(a => {
                const docUrl = a.document_url || "";
                const verifyUrl = a.credential_url || "";
                const hasImgThumb = docUrl && isImageUrl(docUrl);
                const icon = iconMap[a.category] || "🏆";
                return `
                    <article class="achievement-card">
                        ${hasImgThumb ? `
                            <div class="achievement-thumb">
                                <img src="${esc(safeUrl(docUrl))}" alt="${esc(a.title)} certificate">
                            </div>` : ""}
                        <div class="achievement-body">
                            <div class="achievement-top-row">
                                <span class="achievement-icon-badge" aria-hidden="true">${icon}</span>
                                <div class="d-flex flex-wrap gap-1 justify-content-end">
                                    ${a.category ? `<span class="achievement-category-pill">${esc(a.category)}</span>` : ""}
                                    ${a.date_label ? `<span class="timeline-date mb-0">${esc(a.date_label)}</span>` : ""}
                                </div>
                            </div>
                            <h5 class="achievement-title">${esc(a.title)}</h5>
                            ${a.issuer ? `<p class="achievement-issuer">${esc(a.issuer)}</p>` : ""}
                            ${a.description ? `<p class="achievement-desc">${esc(a.description)}</p>` : ""}
                            ${(docUrl || verifyUrl) ? `
                                <div class="achievement-actions">
                                    ${docUrl ? `
                                        <a href="${esc(safeUrl(docUrl))}" target="_blank" rel="noopener" class="aurora-card-action">
                                            <span>Certificate</span>
                                            <span class="btn-arrow-circle" aria-hidden="true">&rarr;</span>
                                        </a>` : ""}
                                    ${verifyUrl ? `
                                        <a href="${esc(safeUrl(verifyUrl))}" target="_blank" rel="noopener" class="aurora-card-action">
                                            <span>Verify</span>
                                            <span class="btn-arrow-circle" aria-hidden="true">&nearr;</span>
                                        </a>` : ""}
                                </div>` : ""}
                        </div>
                    </article>`;
            }).join("");

            if (typeof window.refreshProjectCarousels === "function") {
                window.refreshProjectCarousels();
            }
        }

        // 8. DOCUMENTS (updates CV link only if a non-local CV document exists)
        const docs = rows(docRes);
        if (docs && docs.length) {
            const cvDoc = docs.find(d => d.category === "cv");
            const cvBtn = document.querySelector("#about .section-header-banner a");
            if (cvDoc && cvBtn) {
                const cvHref = cvDoc.source_type === "external_link" ? cvDoc.external_url : cvDoc.file_url;
                if (cvHref && !cvHref.startsWith("/static/")) cvBtn.href = safeUrl(cvHref);
            }
            const docSection = document.getElementById("dynamic-documents");
            const docList = document.getElementById("dynamic-documents-list");
            const extraDocs = docs.filter(d => d.category !== "cv" && d.category !== "report");
            if (docSection && docList && extraDocs.length) {
                docList.innerHTML = extraDocs.map(d => {
                    const href = d.source_type === "external_link" ? d.external_url : d.file_url;
                    return `
                        <div class="col-md-6 col-lg-4">
                            <div class="about-card">
                                <span class="timeline-date mb-2">${esc(d.category.replace("_", " "))}</span>
                                <h5 class="serif-heading mb-2">${esc(d.title)}</h5>
                                ${d.description ? `<p class="timeline-grade mb-3">${esc(d.description)}</p>` : ""}
                                ${href ? `
                                    <a href="${esc(safeUrl(href))}" target="_blank" rel="noopener" class="aurora-card-action">
                                        <span>Open Document</span>
                                        <span class="btn-arrow-circle" aria-hidden="true">&rarr;</span>
                                    </a>` : ""}
                            </div>
                        </div>`;
                }).join("");
                docSection.classList.remove("d-none");
            }
        }
    } catch (err) {
        console.warn("Dynamic portfolio sync fell back to static defaults:", err);
    }
})();
