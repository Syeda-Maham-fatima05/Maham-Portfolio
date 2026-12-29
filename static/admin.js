/* Aurora Studio Admin Dashboard Controller */
window.AdminApp = (function () {
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || "";
    const editorModal = new bootstrap.Modal(document.getElementById("editorModal"));
    const confirmModal = new bootstrap.Modal(document.getElementById("confirmDeleteModal"));

    const state = {
        activePanel: "overview",
        projectFilter: "all",
        gdFilter: "all",
        profileId: null,
        projects: [],
        project_sections: [],
        documents: [],
        skills: [],
        education: [],
        experience: [],
        achievements: [],
        graphic_design_items: [],
        social_links: [],
        onSave: null,
        onConfirmDelete: null
    };

    const panelMeta = {
        overview: { title: "Overview", action: "" },
        projects: { title: "Projects", action: '<button type="button" class="btn-aurora-primary py-2 px-4" onclick="AdminApp.openProjectModal()">+ Add Project</button>' },
        documents: { title: "PDFs & Documents", action: '<button type="button" class="btn-aurora-coral py-2 px-4" onclick="AdminApp.openDocumentModal()">+ Add Document</button>' },
        skills: { title: "Skills", action: '<button type="button" class="btn-aurora-primary py-2 px-4" onclick="AdminApp.openSkillModal()">+ Add Skill</button>' },
        education: { title: "Education", action: '<button type="button" class="btn-aurora-primary py-2 px-4" onclick="AdminApp.openEducationModal()">+ Add Education</button>' },
        experience: { title: "Experience", action: '<button type="button" class="btn-aurora-primary py-2 px-4" onclick="AdminApp.openExperienceModal()">+ Add Experience</button>' },
        achievements: { title: "Achievements & Certifications", action: '<button type="button" class="btn-aurora-primary py-2 px-4" onclick="AdminApp.openAchievementModal()">+ Add Achievement</button>' },
        graphic_design: { title: "Graphic Design Gallery", action: '<button type="button" class="btn-aurora-coral py-2 px-4" onclick="AdminApp.openGraphicDesignModal()">+ Add Picture / Video</button>' },
        profile: { title: "Profile & Social Links", action: "" }
    };

    function esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function toast(message, type = "info") {
        const container = document.getElementById("toastContainer");
        const el = document.createElement("div");
        el.className = `admin-toast ${type}`;
        el.textContent = message;
        container.appendChild(el);
        setTimeout(() => {
            el.style.opacity = "0";
            el.style.transition = "opacity 0.25s ease";
            setTimeout(() => el.remove(), 260);
        }, 3200);
    }

    async function api(url, options = {}) {
        const headers = Object.assign({ "X-CSRF-Token": csrfToken }, options.headers || {});
        if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(options.body);
        }
        const res = await fetch(url, Object.assign({}, options, { headers }));
        if (res.status === 401) {
            window.location.href = "/admin/login";
            throw new Error("Session expired.");
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || `Request failed (${res.status})`);
        }
        return data;
    }

    async function uploadFile(file, bucket, folder = "") {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("bucket", bucket);
        if (folder) fd.append("folder", folder);
        return api("/admin/api/upload", { method: "POST", body: fd });
    }

    function setModal(title, bodyHtml, onSave, saveLabel = "Save Changes") {
        document.getElementById("editorModalTitle").textContent = title;
        document.getElementById("editorModalBody").innerHTML = bodyHtml;
        const saveBtn = document.getElementById("editorModalSave");
        saveBtn.textContent = saveLabel;
        saveBtn.disabled = false;
        state.onSave = onSave;
        editorModal.show();
    }

    function confirmDelete(label, fn) {
        document.getElementById("confirmDeleteText").textContent = `Are you sure you want to permanently delete "${label}"? This action cannot be undone.`;
        state.onConfirmDelete = fn;
        confirmModal.show();
    }

    document.getElementById("editorModalSave").addEventListener("click", async () => {
        if (!state.onSave) return;
        const btn = document.getElementById("editorModalSave");
        btn.disabled = true;
        try {
            await state.onSave();
            editorModal.hide();
        } catch (err) {
            toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    });

    document.getElementById("confirmDeleteBtn").addEventListener("click", async () => {
        if (!state.onConfirmDelete) return;
        const btn = document.getElementById("confirmDeleteBtn");
        btn.disabled = true;
        try {
            await state.onConfirmDelete();
            confirmModal.hide();
        } catch (err) {
            toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    });

    // Sidebar Navigation
    const sidebar = document.getElementById("adminSidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    document.getElementById("mobileMenuBtn")?.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        backdrop.classList.toggle("show");
    });
    backdrop?.addEventListener("click", () => {
        sidebar.classList.remove("open");
        backdrop.classList.remove("show");
    });

    function switchPanel(panel) {
        state.activePanel = panel;
        document.querySelectorAll(".admin-nav-btn").forEach(b => b.classList.toggle("active", b.dataset.panel === panel));
        document.querySelectorAll(".admin-panel").forEach(p => p.classList.toggle("active", p.id === `panel-${panel}`));
        document.getElementById("topbarTitle").textContent = panelMeta[panel].title;
        document.getElementById("topbarActions").innerHTML = panelMeta[panel].action;
        sidebar.classList.remove("open");
        backdrop.classList.remove("show");
        loadPanel(panel);
    }

    document.querySelectorAll(".admin-nav-btn").forEach(btn => {
        btn.addEventListener("click", () => switchPanel(btn.dataset.panel));
    });

    document.querySelectorAll("[data-proj-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.projectFilter = btn.dataset.projFilter;
            document.querySelectorAll("[data-proj-filter]").forEach(b => {
                b.style.background = b === btn ? "var(--lavender-soft)" : "#fff";
            });
            renderProjects();
        });
    });

    document.querySelectorAll("[data-gd-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.gdFilter = btn.dataset.gdFilter;
            document.querySelectorAll("[data-gd-filter]").forEach(b => {
                b.style.background = b === btn ? "var(--lavender-soft)" : "#fff";
            });
            renderGraphicDesign();
        });
    });

    function quickAdd(panel) {
        switchPanel(panel);
        setTimeout(() => {
            if (panel === "projects") openProjectModal();
            else if (panel === "documents") openDocumentModal();
            else if (panel === "skills") openSkillModal();
            else if (panel === "education") openEducationModal();
            else if (panel === "experience") openExperienceModal();
            else if (panel === "achievements") openAchievementModal();
        }, 120);
    }

    async function loadPanel(panel) {
        try {
            if (panel === "overview") await loadOverview();
            else if (panel === "projects") await Promise.all([loadTable("projects", renderProjects), loadProjectSections()]);
            else if (panel === "documents") await loadTable("documents", renderDocuments);
            else if (panel === "skills") await loadTable("skills", renderSkills);
            else if (panel === "education") await loadTable("education", renderEducation);
            else if (panel === "experience") await loadTable("experience", renderExperience);
            else if (panel === "achievements") await loadTable("achievements", renderAchievements);
            else if (panel === "graphic_design") await loadTable("graphic_design_items", renderGraphicDesign);
            else if (panel === "profile") {
                await Promise.all([loadProfile(), loadTable("social_links", renderSocialLinks)]);
            }
        } catch (err) {
            toast(err.message, "error");
        }
    }

    async function loadOverview() {
        const stats = await api("/admin/api/overview");
        document.getElementById("statProjects").textContent = stats.projects_total;
        document.getElementById("statProjectsMeta").textContent = `${stats.projects_published} published · ${stats.projects_draft} draft`;
        document.getElementById("statDocuments").textContent = stats.documents_total;
        document.getElementById("statDocumentsMeta").textContent = `${stats.documents_public} public · ${stats.documents_total - stats.documents_public} private`;
        document.getElementById("statSkills").textContent = stats.skills_total;
        document.getElementById("statEducation").textContent = stats.education_total;
        document.getElementById("statExperience").textContent = stats.experience_total;
        document.getElementById("statAchievements").textContent = stats.achievements_total;
    }

    async function loadTable(table, renderFn) {
        const data = await api(`/admin/api/${table}`);
        state[table] = data.items || [];
        renderFn();
    }

    // =========================================================================
    // PROJECT SECTION DESCRIPTIONS
    // =========================================================================
    async function loadProjectSections() {
        const wrap = document.getElementById("projectSectionsFormWrap");
        if (!wrap) return;
        try {
            const data = await api("/admin/api/project_sections");
            state.project_sections = data.items || [];
            if (!state.project_sections.length) {
                wrap.innerHTML = `<div class="col-12 small" style="color:var(--plum-soft);">Run migration <code>004_section_descriptions_and_project_type.sql</code> in Supabase to enable editable section descriptions.</div>`;
                return;
            }
            wrap.innerHTML = state.project_sections.map(sec => `
                <div class="col-md-4">
                    <label class="form-label aurora-label">${esc(sec.title)}</label>
                    <textarea class="form-control aurora-input section-desc-input" rows="3" data-section-id="${sec.id}">${esc(sec.description)}</textarea>
                </div>
            `).join("");
        } catch (err) {
            wrap.innerHTML = `<div class="col-12 small text-danger">Could not load section descriptions. Make sure migration <code>004</code> has been run in Supabase.</div>`;
        }
    }

    document.getElementById("saveSectionDescsBtn")?.addEventListener("click", async () => {
        const inputs = Array.from(document.querySelectorAll(".section-desc-input"));
        if (!inputs.length) return;
        const btn = document.getElementById("saveSectionDescsBtn");
        btn.disabled = true;
        try {
            await Promise.all(inputs.map(el =>
                api(`/admin/api/project_sections/${el.dataset.sectionId}`, {
                    method: "PATCH",
                    body: { description: el.value.trim() }
                })
            ));
            toast("Section descriptions updated!", "success");
            await loadProjectSections();
        } catch (err) {
            toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    });

    // =========================================================================
    // PROJECTS
    // =========================================================================
    function renderProjects() {
        const wrap = document.getElementById("projectsList");
        const filtered = state.projectFilter === "all"
            ? state.projects
            : state.projects.filter(p => p.category === state.projectFilter);

        if (!filtered.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No projects found in this category. Click <strong>+ Add Project</strong> to create one.</div></div>`;
            return;
        }

        wrap.innerHTML = filtered.map(p => `
            <div class="col-md-6 col-xl-4">
                <div class="admin-item-card">
                    ${p.thumbnail_url
                        ? `<img src="${esc(p.thumbnail_url)}" class="admin-thumb" style="${p.thumbnail_filter ? `filter:${esc(p.thumbnail_filter)}` : ""}" alt="${esc(p.title)}">`
                        : `<div class="admin-thumb-placeholder">No thumbnail</div>`}
                    <div class="d-flex flex-wrap gap-1 mb-2">
                        <span class="admin-badge badge-cat">${esc(p.category)}</span>
                        ${p.project_type ? `<span class="admin-badge badge-featured">${esc(p.project_type)}</span>` : ""}
                        <span class="admin-badge ${p.status === "published" ? "badge-published" : "badge-draft"}">${esc(p.status)}</span>
                        ${p.is_featured ? `<span class="admin-badge badge-featured">★ Featured</span>` : ""}
                        <span class="admin-tag">#${Number(p.display_order || 0)}</span>
                    </div>
                    <h5 class="serif-heading mb-1" style="font-size:1.1rem;">${esc(p.title)}</h5>
                    <p class="small mb-2 flex-grow-1" style="color:var(--plum-soft);">${esc((p.description || "").slice(0, 120))}${(p.description || "").length > 120 ? "…" : ""}</p>
                    ${(p.technologies || []).length ? `<div class="d-flex flex-wrap gap-1 mb-3">${p.technologies.map(t => `<span class="admin-tag">${esc(t)}</span>`).join("")}</div>` : ""}
                    <div class="d-flex flex-wrap gap-2 mt-auto pt-2 border-top" style="border-color:var(--border-subtle)!important;">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openProjectModal('${p.id}')">Edit</button>
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.toggleProjectStatus('${p.id}')">${p.status === "published" ? "Set Draft" : "Publish"}</button>
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteItem('projects','${p.id}','${esc(p.title)}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    async function toggleProjectStatus(id) {
        const proj = state.projects.find(x => x.id === id);
        if (!proj) return;
        const next = proj.status === "published" ? "draft" : "published";
        await api(`/admin/api/projects/${id}`, { method: "PATCH", body: { status: next } });
        toast(`Project marked as ${next}.`, "success");
        await loadTable("projects", renderProjects);
    }

    async function openProjectModal(id = null) {
        const p = id ? state.projects.find(x => x.id === id) || {} : {
            title: "", description: "", category: "software", project_type: "", technologies: [],
            thumbnail_url: "", thumbnail_path: "", thumbnail_filter: "",
            github_url: "", live_demo_url: "", demo_video_url: "",
            demo_pictures_url: "", pdf_url: "", action_label: "GitHub",
            is_featured: false, status: "published", display_order: state.projects.length + 1
        };

        let existingImages = [];
        if (id) {
            try {
                const res = await api(`/admin/api/project_images?project_id=${encodeURIComponent(id)}`);
                existingImages = res.items || [];
            } catch (_) {}
        }

        const body = `
            <div class="row g-3">
                <div class="col-md-8">
                    <label class="form-label aurora-label">Project Title *</label>
                    <input type="text" id="p_title" class="form-control aurora-input" value="${esc(p.title)}" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label aurora-label">Category</label>
                    <select id="p_category" class="form-select aurora-input">
                        ${["highlighted","software","hardware","graphic_design","other"].map(c =>
                            `<option value="${c}" ${p.category === c ? "selected" : ""}>${c.replace("_"," ")}</option>`
                        ).join("")}
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Project Type Label (optional)</label>
                    <select id="p_project_type" class="form-select aurora-input">
                        <option value="" ${!p.project_type ? "selected" : ""}>None (no label)</option>
                        ${["Semester Project", "Internship Project", "Personal Project"].map(t =>
                            `<option value="${t}" ${p.project_type === t ? "selected" : ""}>${t}</option>`
                        ).join("")}
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Button Label</label>
                    <input type="text" id="p_action_label" class="form-control aurora-input" value="${esc(p.action_label || "GitHub")}">
                </div>
                <div class="col-12">
                    <label class="form-label aurora-label">Description</label>
                    <textarea id="p_description" class="form-control aurora-input" rows="3">${esc(p.description)}</textarea>
                </div>
                <div class="col-12">
                    <label class="form-label aurora-label">Technologies / Tools (comma-separated)</label>
                    <input type="text" id="p_technologies" class="form-control aurora-input" value="${esc((p.technologies || []).join(", "))}" placeholder="Python, Flask, Supabase">
                </div>

                <div class="col-md-6">
                    <label class="form-label aurora-label">Upload Thumbnail (project-images/)</label>
                    <input type="file" id="p_thumb_file" class="form-control aurora-input" accept="image/png,image/jpeg,image/webp,image/gif">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Or Thumbnail URL</label>
                    <input type="text" id="p_thumbnail_url" class="form-control aurora-input" value="${esc(p.thumbnail_url)}" placeholder="https://... or /static/projects/...">
                </div>

                <div class="col-12">
                    <label class="form-label aurora-label">Upload Multiple Gallery Images (project-gallery/)</label>
                    <input type="file" id="p_gallery_files" class="form-control aurora-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple>
                    ${existingImages.length ? `
                        <div class="admin-gallery-grid mt-2" id="p_gallery_existing">
                            ${existingImages.map(img => `
                                <div class="admin-gallery-item" data-img-id="${img.id}">
                                    <img src="${esc(img.image_url)}" alt="${esc(img.caption)}">
                                    <button type="button" class="admin-gallery-del" title="Remove image" onclick="AdminApp.deleteGalleryImage('${img.id}','${esc(img.storage_path || "")}')">&times;</button>
                                </div>
                            `).join("")}
                        </div>` : `<div class="form-text">You can attach multiple gallery photos to this project.</div>`}
                </div>

                <div class="col-md-6">
                    <label class="form-label aurora-label">GitHub Repository URL</label>
                    <input type="text" id="p_github_url" class="form-control aurora-input" value="${esc(p.github_url)}" placeholder="https://github.com/...">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Live Demo URL</label>
                    <input type="text" id="p_live_demo_url" class="form-control aurora-input" value="${esc(p.live_demo_url)}" placeholder="https://...">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Demo Video URL</label>
                    <input type="text" id="p_demo_video_url" class="form-control aurora-input" value="${esc(p.demo_video_url)}" placeholder="https://...">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Demo Pictures URL</label>
                    <input type="text" id="p_demo_pictures_url" class="form-control aurora-input" value="${esc(p.demo_pictures_url)}" placeholder="https://...">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">PDF / Report URL</label>
                    <input type="text" id="p_pdf_url" class="form-control aurora-input" value="${esc(p.pdf_url)}" placeholder="https://... or /static/pdfs/...">
                </div>
                <div class="col-md-2">
                    <label class="form-label aurora-label">Order</label>
                    <input type="number" id="p_order" class="form-control aurora-input" value="${Number(p.display_order || 0)}">
                </div>
                <div class="col-md-4">
                    <label class="form-label aurora-label">Visibility</label>
                    <select id="p_status" class="form-select aurora-input">
                        <option value="published" ${p.status === "published" ? "selected" : ""}>Published</option>
                        <option value="draft" ${p.status === "draft" ? "selected" : ""}>Draft</option>
                    </select>
                </div>
                <div class="col-12">
                    <div class="form-check form-switch">
                        <input class="form-check-input" type="checkbox" id="p_featured" ${p.is_featured ? "checked" : ""}>
                        <label class="form-check-label fw-semibold" for="p_featured">Mark as Featured Project (highlights at top of Projects section)</label>
                    </div>
                </div>
            </div>
        `;

        setModal(id ? "Edit Project" : "Add New Project", body, async () => {
            const title = document.getElementById("p_title").value.trim();
            if (!title) throw new Error("Project title is required.");

            let thumbnail_url = document.getElementById("p_thumbnail_url").value.trim();
            let thumbnail_path = p.thumbnail_path || "";

            const thumbFile = document.getElementById("p_thumb_file").files[0];
            if (thumbFile) {
                const up = await uploadFile(thumbFile, "project-images");
                thumbnail_url = up.file_url;
                thumbnail_path = up.storage_path;
            }

            const payload = {
                title,
                description: document.getElementById("p_description").value.trim(),
                category: document.getElementById("p_category").value,
                project_type: document.getElementById("p_project_type").value,
                technologies: document.getElementById("p_technologies").value,
                action_label: document.getElementById("p_action_label").value.trim() || "GitHub",
                thumbnail_url,
                thumbnail_path,
                thumbnail_filter: p.thumbnail_filter || "",
                github_url: document.getElementById("p_github_url").value.trim(),
                live_demo_url: document.getElementById("p_live_demo_url").value.trim(),
                demo_video_url: document.getElementById("p_demo_video_url").value.trim(),
                demo_pictures_url: document.getElementById("p_demo_pictures_url").value.trim(),
                pdf_url: document.getElementById("p_pdf_url").value.trim(),
                display_order: Number(document.getElementById("p_order").value || 0),
                status: document.getElementById("p_status").value,
                is_featured: document.getElementById("p_featured").checked
            };

            let savedId = id;
            if (id) {
                await api(`/admin/api/projects/${id}`, { method: "PATCH", body: payload });
            } else {
                const res = await api("/admin/api/projects", { method: "POST", body: payload });
                savedId = res.item?.id;
            }

            // Upload gallery images if selected
            const galleryFiles = Array.from(document.getElementById("p_gallery_files").files || []);
            if (savedId && galleryFiles.length) {
                for (let i = 0; i < galleryFiles.length; i++) {
                    const up = await uploadFile(galleryFiles[i], "project-gallery", savedId);
                    await api("/admin/api/project_images", {
                        method: "POST",
                        body: {
                            project_id: savedId,
                            image_url: up.file_url,
                            storage_path: up.storage_path,
                            caption: "",
                            display_order: existingImages.length + i + 1
                        }
                    });
                }
            }

            toast(id ? "Project updated!" : "Project created!", "success");
            await loadTable("projects", renderProjects);
        }, id ? "Update Project" : "Publish / Save");
    }

    async function deleteGalleryImage(imageId, storagePath) {
        await api(`/admin/api/project_images/${imageId}`, { method: "DELETE" });
        if (storagePath) {
            api("/admin/api/storage/delete", { method: "POST", body: { bucket: "project-gallery", path: storagePath } }).catch(() => {});
        }
        document.querySelector(`[data-img-id="${imageId}"]`)?.remove();
        toast("Gallery image removed.", "success");
    }

    // =========================================================================
    // DOCUMENTS & PDFs
    // =========================================================================
    function renderDocuments() {
        const wrap = document.getElementById("documentsList");
        if (!state.documents.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No documents yet. Upload a PDF or add a Google Drive link!</div></div>`;
            return;
        }
        wrap.innerHTML = state.documents.map(d => {
            const href = d.source_type === "external_link" ? d.external_url : d.file_url;
            return `
            <div class="col-md-6 col-xl-4">
                <div class="admin-item-card">
                    <div class="d-flex flex-wrap gap-1 mb-2">
                        <span class="admin-badge badge-cat">${esc(d.category)}</span>
                        <span class="admin-badge ${d.is_public ? "badge-published" : "badge-private"}">${d.is_public ? "Public" : "Private"}</span>
                        <span class="admin-tag">${d.source_type === "external_link" ? "Drive / Link" : "Uploaded"}</span>
                    </div>
                    <h5 class="serif-heading mb-1" style="font-size:1.1rem;">${esc(d.title)}</h5>
                    <p class="small mb-3 flex-grow-1" style="color:var(--plum-soft);">${esc(d.description || "No description")}</p>
                    <div class="d-flex flex-wrap gap-2 mt-auto pt-2 border-top" style="border-color:var(--border-subtle)!important;">
                        ${d.is_public && href
                            ? `<a href="${esc(href)}" target="_blank" class="admin-icon-btn text-decoration-none">Open &nearr;</a>`
                            : d.storage_bucket && d.storage_path
                                ? `<button type="button" class="admin-icon-btn" onclick="AdminApp.openPrivateDoc('${esc(d.storage_bucket)}','${esc(d.storage_path)}')">Preview</button>`
                                : ""}
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openDocumentModal('${d.id}')">Edit / Replace</button>
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteDocument('${d.id}')">Delete</button>
                    </div>
                </div>
            </div>`;
        }).join("");
    }

    async function openPrivateDoc(bucket, path) {
        try {
            const res = await api("/admin/api/storage/signed-url", { method: "POST", body: { bucket, path } });
            window.open(res.signed_url, "_blank", "noopener");
        } catch (err) {
            toast(err.message, "error");
        }
    }

    function openDocumentModal(id = null) {
        const d = id ? state.documents.find(x => x.id === id) || {} : {
            title: "", description: "", category: "cv", source_type: "upload",
            file_url: "", external_url: "", storage_bucket: "", storage_path: "",
            is_public: true, display_order: state.documents.length + 1
        };

        const body = `
            <div class="row g-3">
                <div class="col-md-8">
                    <label class="form-label aurora-label">Document Title *</label>
                    <input type="text" id="d_title" class="form-control aurora-input" value="${esc(d.title)}" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label aurora-label">Category</label>
                    <select id="d_category" class="form-select aurora-input">
                        ${["cv","certificate","project_doc","report","other"].map(c =>
                            `<option value="${c}" ${d.category === c ? "selected" : ""}>${c.replace("_"," ")}</option>`
                        ).join("")}
                    </select>
                </div>
                <div class="col-12">
                    <label class="form-label aurora-label">Description</label>
                    <textarea id="d_description" class="form-control aurora-input" rows="2">${esc(d.description)}</textarea>
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Source Type</label>
                    <select id="d_source_type" class="form-select aurora-input">
                        <option value="upload" ${d.source_type === "upload" ? "selected" : ""}>Upload File to Supabase Storage</option>
                        <option value="external_link" ${d.source_type === "external_link" ? "selected" : ""}>External / Google Drive Sharing Link</option>
                    </select>
                </div>
                <div class="col-md-3">
                    <label class="form-label aurora-label">Order</label>
                    <input type="number" id="d_order" class="form-control aurora-input" value="${Number(d.display_order || 0)}">
                </div>
                <div class="col-md-3 d-flex align-items-end pb-2">
                    <div class="form-check form-switch">
                        <input class="form-check-input" type="checkbox" id="d_public" ${d.is_public ? "checked" : ""}>
                        <label class="form-check-label fw-semibold" for="d_public">Public</label>
                    </div>
                </div>
                <div class="col-12" id="d_upload_group">
                    <label class="form-label aurora-label">${id ? "Replace PDF / File (optional)" : "Upload PDF / File"}</label>
                    <input type="file" id="d_file" class="form-control aurora-input" accept="application/pdf,image/png,image/jpeg,image/webp">
                    <div class="form-text">Private documents are stored securely in <code>private-documents</code> (admin-only signed URL).</div>
                    ${d.file_url ? `<div class="small mt-1">Current: <a href="${esc(d.file_url)}" target="_blank">${esc(d.file_url)}</a></div>` : ""}
                </div>
                <div class="col-12" id="d_link_group">
                    <label class="form-label aurora-label">Google Drive / External Link</label>
                    <input type="text" id="d_external_url" class="form-control aurora-input" value="${esc(d.external_url)}" placeholder="https://drive.google.com/file/d/...">
                </div>
            </div>
        `;

        setModal(id ? "Edit Document" : "Add Document", body, async () => {
            const title = document.getElementById("d_title").value.trim();
            if (!title) throw new Error("Document title is required.");
            const category = document.getElementById("d_category").value;
            const source_type = document.getElementById("d_source_type").value;
            const is_public = document.getElementById("d_public").checked;

            let file_url = d.file_url || "";
            let storage_bucket = d.storage_bucket || "";
            let storage_path = d.storage_path || "";
            const external_url = document.getElementById("d_external_url").value.trim();

            if (source_type === "upload") {
                const file = document.getElementById("d_file").files[0];
                if (file) {
                    const targetBucket = !is_public
                        ? "private-documents"
                        : category === "certificate" ? "certificates" : "documents";
                    const up = await uploadFile(file, targetBucket, category);
                    if (storage_bucket && storage_path) {
                        api("/admin/api/storage/delete", { method: "POST", body: { bucket: storage_bucket, path: storage_path } }).catch(() => {});
                    }
                    file_url = up.file_url;
                    storage_bucket = up.storage_bucket;
                    storage_path = up.storage_path;
                }
            } else if (!external_url) {
                throw new Error("Please paste an external or Google Drive sharing URL.");
            }

            const payload = {
                title,
                description: document.getElementById("d_description").value.trim(),
                category,
                source_type,
                file_url,
                external_url,
                storage_bucket,
                storage_path,
                is_public,
                display_order: Number(document.getElementById("d_order").value || 0)
            };

            if (id) await api(`/admin/api/documents/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/documents", { method: "POST", body: payload });

            toast(id ? "Document updated!" : "Document added!", "success");
            await loadTable("documents", renderDocuments);
        });

        const toggleSrc = () => {
            const isUpload = document.getElementById("d_source_type").value === "upload";
            document.getElementById("d_upload_group").style.display = isUpload ? "block" : "none";
            document.getElementById("d_link_group").style.display = isUpload ? "none" : "block";
        };
        document.getElementById("d_source_type").addEventListener("change", toggleSrc);
        toggleSrc();
    }

    function deleteDocument(id) {
        const doc = state.documents.find(d => d.id === id);
        if (!doc) return;
        confirmDelete(doc.title, async () => {
            await api(`/admin/api/documents/${id}`, { method: "DELETE" });
            if (doc.storage_bucket && doc.storage_path) {
                api("/admin/api/storage/delete", { method: "POST", body: { bucket: doc.storage_bucket, path: doc.storage_path } }).catch(() => {});
            }
            toast("Document deleted.", "success");
            await loadTable("documents", renderDocuments);
        });
    }

    // =========================================================================
    // SKILLS
    // =========================================================================
    function renderSkills() {
        const wrap = document.getElementById("skillsList");
        if (!state.skills.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No skills added yet.</div></div>`;
            return;
        }
        wrap.innerHTML = state.skills.map(s => `
            <div class="col-md-6">
                <div class="admin-item-card">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                            <div class="fw-semibold">${esc(s.icon || "✨")} ${esc(s.name)}</div>
                            <div class="small" style="color:var(--plum-soft);">${esc(s.category)} · ${Number(s.proficiency)}%</div>
                        </div>
                        <span class="admin-badge ${s.is_published ? "badge-published" : "badge-draft"}">${s.is_published ? "Published" : "Hidden"}</span>
                    </div>
                    <div class="progress aurora-progress mb-3">
                        <div class="progress-bar" style="width:${Number(s.proficiency)}%"></div>
                    </div>
                    <div class="d-flex gap-2 mt-auto">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openSkillModal('${s.id}')">Edit</button>
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteItem('skills','${s.id}','${esc(s.name)}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    function openSkillModal(id = null) {
        const s = id ? state.skills.find(x => x.id === id) || {} : {
            name: "", category: "Technical", proficiency: 80, icon: "✨", display_order: state.skills.length + 1, is_published: true
        };
        const body = `
            <div class="row g-3">
                <div class="col-md-8"><label class="form-label aurora-label">Skill Name *</label><input type="text" id="s_name" class="form-control aurora-input" value="${esc(s.name)}"></div>
                <div class="col-md-4"><label class="form-label aurora-label">Icon / Emoji</label><input type="text" id="s_icon" class="form-control aurora-input" value="${esc(s.icon)}"></div>
                <div class="col-md-6"><label class="form-label aurora-label">Category</label><input type="text" id="s_category" class="form-control aurora-input" value="${esc(s.category)}"></div>
                <div class="col-md-3"><label class="form-label aurora-label">Order</label><input type="number" id="s_order" class="form-control aurora-input" value="${Number(s.display_order || 0)}"></div>
                <div class="col-md-3 d-flex align-items-end pb-2"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="s_pub" ${s.is_published ? "checked" : ""}><label class="form-check-label" for="s_pub">Published</label></div></div>
                <div class="col-12">
                    <label class="form-label aurora-label">Proficiency: <span id="s_prof_val">${Number(s.proficiency)}</span>%</label>
                    <input type="range" id="s_prof" min="0" max="100" value="${Number(s.proficiency)}" class="form-range" oninput="document.getElementById('s_prof_val').textContent=this.value">
                </div>
            </div>
        `;
        setModal(id ? "Edit Skill" : "Add Skill", body, async () => {
            const name = document.getElementById("s_name").value.trim();
            if (!name) throw new Error("Skill name is required.");
            const payload = {
                name,
                icon: document.getElementById("s_icon").value.trim() || "✨",
                category: document.getElementById("s_category").value.trim() || "Technical",
                proficiency: Number(document.getElementById("s_prof").value),
                display_order: Number(document.getElementById("s_order").value || 0),
                is_published: document.getElementById("s_pub").checked
            };
            if (id) await api(`/admin/api/skills/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/skills", { method: "POST", body: payload });
            toast(id ? "Skill updated!" : "Skill added!", "success");
            await loadTable("skills", renderSkills);
        });
    }

    // =========================================================================
    // EDUCATION
    // =========================================================================
    function renderEducation() {
        const wrap = document.getElementById("educationList");
        if (!state.education.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No education entries yet.</div></div>`;
            return;
        }
        wrap.innerHTML = state.education.map(e => `
            <div class="col-md-6">
                <div class="admin-item-card">
                    <div class="d-flex justify-content-between mb-2">
                        <span class="timeline-date">${esc(e.start_date)}${e.end_date ? ` - ${esc(e.end_date)}` : ""}</span>
                        <span class="admin-badge ${e.is_published ? "badge-published" : "badge-draft"}">${e.is_published ? "Published" : "Hidden"}</span>
                    </div>
                    <h5 class="serif-heading mb-1">${esc(e.institution)}</h5>
                    <div class="small fw-semibold mb-1" style="color:var(--plum-mid);">${esc(e.degree)}</div>
                    <div class="small mb-2" style="color:var(--plum-soft);">${esc(e.grade)}</div>
                    ${e.description ? `<p class="small mb-3" style="color:var(--plum-soft);">${esc(e.description)}</p>` : ""}
                    <div class="d-flex gap-2 mt-auto pt-2 border-top" style="border-color:var(--border-subtle)!important;">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openEducationModal('${e.id}')">Edit</button>
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteItem('education','${e.id}','${esc(e.institution)}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    function openEducationModal(id = null) {
        const e = id ? state.education.find(x => x.id === id) || {} : {
            institution: "", degree: "", start_date: "", end_date: "", grade: "", description: "", display_order: state.education.length + 1, is_published: true
        };
        const body = `
            <div class="row g-3">
                <div class="col-md-6"><label class="form-label aurora-label">Institution Name *</label><input type="text" id="e_inst" class="form-control aurora-input" value="${esc(e.institution)}"></div>
                <div class="col-md-6"><label class="form-label aurora-label">Degree / Program *</label><input type="text" id="e_deg" class="form-control aurora-input" value="${esc(e.degree)}"></div>
                <div class="col-md-4"><label class="form-label aurora-label">Start Date</label><input type="text" id="e_start" class="form-control aurora-input" value="${esc(e.start_date)}" placeholder="2024"></div>
                <div class="col-md-4"><label class="form-label aurora-label">End Date</label><input type="text" id="e_end" class="form-control aurora-input" value="${esc(e.end_date)}" placeholder="Present"></div>
                <div class="col-md-4"><label class="form-label aurora-label">CGPA / Grade</label><input type="text" id="e_grade" class="form-control aurora-input" value="${esc(e.grade)}" placeholder="Grade: 3.74 CGPA"></div>
                <div class="col-12"><label class="form-label aurora-label">Description</label><textarea id="e_desc" class="form-control aurora-input" rows="2">${esc(e.description)}</textarea></div>
                <div class="col-md-4"><label class="form-label aurora-label">Order</label><input type="number" id="e_order" class="form-control aurora-input" value="${Number(e.display_order || 0)}"></div>
                <div class="col-md-8 d-flex align-items-end pb-2"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="e_pub" ${e.is_published ? "checked" : ""}><label class="form-check-label" for="e_pub">Published</label></div></div>
            </div>
        `;
        setModal(id ? "Edit Education" : "Add Education", body, async () => {
            const institution = document.getElementById("e_inst").value.trim();
            const degree = document.getElementById("e_deg").value.trim();
            if (!institution || !degree) throw new Error("Institution and degree are required.");
            const payload = {
                institution, degree,
                start_date: document.getElementById("e_start").value.trim(),
                end_date: document.getElementById("e_end").value.trim(),
                grade: document.getElementById("e_grade").value.trim(),
                description: document.getElementById("e_desc").value.trim(),
                display_order: Number(document.getElementById("e_order").value || 0),
                is_published: document.getElementById("e_pub").checked
            };
            if (id) await api(`/admin/api/education/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/education", { method: "POST", body: payload });
            toast(id ? "Education updated!" : "Education added!", "success");
            await loadTable("education", renderEducation);
        });
    }

    // =========================================================================
    // EXPERIENCE
    // =========================================================================
    function renderExperience() {
        const wrap = document.getElementById("experienceList");
        if (!state.experience.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No experience entries yet. Add internships, jobs, or positions!</div></div>`;
            return;
        }
        wrap.innerHTML = state.experience.map(x => `
            <div class="col-md-6">
                <div class="admin-item-card">
                    <div class="d-flex justify-content-between mb-2">
                        <span class="admin-badge badge-cat">${esc(x.role_type)}</span>
                        <span class="admin-badge ${x.is_published ? "badge-published" : "badge-draft"}">${x.is_published ? "Published" : "Hidden"}</span>
                    </div>
                    <h5 class="serif-heading mb-1">${esc(x.title)}</h5>
                    <div class="small fw-semibold mb-1" style="color:var(--plum-mid);">${esc(x.organization)}</div>
                    <div class="small mb-2" style="color:var(--coral-hover);">${esc(x.start_date)}${x.end_date ? ` - ${esc(x.end_date)}` : ""}</div>
                    <p class="small mb-3 flex-grow-1" style="color:var(--plum-soft);">${esc(x.description)}</p>
                    <div class="d-flex flex-wrap gap-2 mt-auto pt-2 border-top" style="border-color:var(--border-subtle)!important;">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openExperienceModal('${x.id}')">Edit</button>
                        ${x.certificate_url ? `<a href="${esc(x.certificate_url)}" target="_blank" class="admin-icon-btn text-decoration-none">Certificate</a>` : ""}
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteItem('experience','${x.id}','${esc(x.title)}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    function openExperienceModal(id = null) {
        const x = id ? state.experience.find(i => i.id === id) || {} : {
            title: "", organization: "", role_type: "internship", start_date: "", end_date: "", description: "", certificate_url: "", display_order: state.experience.length + 1, is_published: true
        };
        const body = `
            <div class="row g-3">
                <div class="col-md-6"><label class="form-label aurora-label">Role / Title *</label><input type="text" id="x_title" class="form-control aurora-input" value="${esc(x.title)}"></div>
                <div class="col-md-6"><label class="form-label aurora-label">Organization *</label><input type="text" id="x_org" class="form-control aurora-input" value="${esc(x.organization)}"></div>
                <div class="col-md-4"><label class="form-label aurora-label">Type</label>
                    <select id="x_type" class="form-select aurora-input">
                        ${["internship","work","position","volunteer"].map(t => `<option value="${t}" ${x.role_type === t ? "selected" : ""}>${t}</option>`).join("")}
                    </select>
                </div>
                <div class="col-md-4"><label class="form-label aurora-label">Start Date</label><input type="text" id="x_start" class="form-control aurora-input" value="${esc(x.start_date)}"></div>
                <div class="col-md-4"><label class="form-label aurora-label">End Date</label><input type="text" id="x_end" class="form-control aurora-input" value="${esc(x.end_date)}"></div>
                <div class="col-12"><label class="form-label aurora-label">Responsibilities / Description</label><textarea id="x_desc" class="form-control aurora-input" rows="3">${esc(x.description)}</textarea></div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Upload Certificate Image / PDF (certificates/)</label>
                    <input type="file" id="x_cert_file" class="form-control aurora-input" accept="application/pdf,image/png,image/jpeg,image/webp">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Or Certificate Image / PDF Link</label>
                    <input type="text" id="x_cert_url" class="form-control aurora-input" value="${esc(x.certificate_url || "")}" placeholder="https://...">
                </div>
                <div class="col-md-4"><label class="form-label aurora-label">Order</label><input type="number" id="x_order" class="form-control aurora-input" value="${Number(x.display_order || 0)}"></div>
                <div class="col-md-8 d-flex align-items-end pb-2"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="x_pub" ${x.is_published ? "checked" : ""}><label class="form-check-label" for="x_pub">Published</label></div></div>
            </div>
        `;
        setModal(id ? "Edit Experience" : "Add Experience", body, async () => {
            const title = document.getElementById("x_title").value.trim();
            const organization = document.getElementById("x_org").value.trim();
            if (!title || !organization) throw new Error("Title and organization are required.");

            let certificate_url = document.getElementById("x_cert_url").value.trim();
            const certFile = document.getElementById("x_cert_file").files[0];
            if (certFile) {
                const up = await uploadFile(certFile, "certificates", "experience");
                certificate_url = up.file_url;
            }

            const payload = {
                title, organization,
                role_type: document.getElementById("x_type").value,
                start_date: document.getElementById("x_start").value.trim(),
                end_date: document.getElementById("x_end").value.trim(),
                description: document.getElementById("x_desc").value.trim(),
                certificate_url,
                display_order: Number(document.getElementById("x_order").value || 0),
                is_published: document.getElementById("x_pub").checked
            };
            if (id) await api(`/admin/api/experience/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/experience", { method: "POST", body: payload });
            toast(id ? "Experience updated!" : "Experience added!", "success");
            await loadTable("experience", renderExperience);
        });
    }

    // =========================================================================
    // ACHIEVEMENTS & CERTIFICATIONS
    // =========================================================================
    function renderAchievements() {
        const wrap = document.getElementById("achievementsList");
        if (!state.achievements.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No achievements or certifications yet. Click <strong>+ Add Achievement</strong> to showcase one.</div></div>`;
            return;
        }
        wrap.innerHTML = state.achievements.map(a => `
            <div class="col-md-6 col-xl-4">
                <div class="admin-item-card">
                    <div class="d-flex justify-content-between align-items-center mb-2 gap-2">
                        <div class="d-flex flex-wrap gap-1">
                            <span class="admin-badge badge-featured">${esc(a.category)}</span>
                            <span class="admin-tag">#${Number(a.display_order || 0)}</span>
                        </div>
                        <span class="admin-badge ${a.is_published ? "badge-published" : "badge-draft"}">${a.is_published ? "Published" : "Draft"}</span>
                    </div>
                    <h5 class="serif-heading mb-1">${esc(a.title)}</h5>
                    <div class="small fw-semibold mb-1" style="color:var(--plum-mid);">${esc(a.issuer)} ${a.date_label ? `· ${esc(a.date_label)}` : ""}</div>
                    <p class="small mb-3 flex-grow-1" style="color:var(--plum-soft);">${esc(a.description)}</p>
                    <div class="d-flex flex-wrap gap-2 mt-auto pt-2 border-top" style="border-color:var(--border-subtle)!important;">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openAchievementModal('${a.id}')">Edit</button>
                        ${a.document_url ? `<a href="${esc(a.document_url)}" target="_blank" class="admin-icon-btn text-decoration-none">Certificate</a>` : ""}
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteItem('achievements','${a.id}','${esc(a.title)}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    function openAchievementModal(id = null) {
        const a = id ? state.achievements.find(i => i.id === id) || {} : {
            title: "", issuer: "", category: "certification", date_label: "", description: "", credential_url: "", document_url: "", display_order: state.achievements.length + 1, is_published: true
        };
        const body = `
            <div class="row g-3">
                <div class="col-md-8"><label class="form-label aurora-label">Achievement Title *</label><input type="text" id="a_title" class="form-control aurora-input" value="${esc(a.title)}"></div>
                <div class="col-md-4"><label class="form-label aurora-label">Category</label>
                    <select id="a_cat" class="form-select aurora-input">
                        ${["achievement","certification","award"].map(c => `<option value="${c}" ${a.category === c ? "selected" : ""}>${c}</option>`).join("")}
                    </select>
                </div>
                <div class="col-md-6"><label class="form-label aurora-label">Organization / Issuing Institution</label><input type="text" id="a_issuer" class="form-control aurora-input" value="${esc(a.issuer)}"></div>
                <div class="col-md-6"><label class="form-label aurora-label">Date or Year</label><input type="text" id="a_date" class="form-control aurora-input" value="${esc(a.date_label)}" placeholder="2026"></div>
                <div class="col-12"><label class="form-label aurora-label">Short Description</label><textarea id="a_desc" class="form-control aurora-input" rows="2">${esc(a.description)}</textarea></div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Upload Certificate Image / PDF (certificates/)</label>
                    <input type="file" id="a_doc_file" class="form-control aurora-input" accept="application/pdf,image/png,image/jpeg,image/webp">
                </div>
                <div class="col-md-6">
                    <label class="form-label aurora-label">Or Certificate URL</label>
                    <input type="text" id="a_doc" class="form-control aurora-input" value="${esc(a.document_url)}" placeholder="https://... or upload on the left">
                </div>
                <div class="col-12"><label class="form-label aurora-label">Verification / Credential Link (optional)</label><input type="text" id="a_cred" class="form-control aurora-input" value="${esc(a.credential_url)}" placeholder="https://..."></div>
                <div class="col-md-4"><label class="form-label aurora-label">Display Order</label><input type="number" id="a_order" class="form-control aurora-input" value="${Number(a.display_order || 0)}"></div>
                <div class="col-md-8 d-flex align-items-end pb-2"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="a_pub" ${a.is_published ? "checked" : ""}><label class="form-check-label fw-semibold" for="a_pub">Published (uncheck to save as Draft)</label></div></div>
            </div>
        `;
        setModal(id ? "Edit Achievement" : "Add Achievement", body, async () => {
            const title = document.getElementById("a_title").value.trim();
            if (!title) throw new Error("Title is required.");

            let document_url = document.getElementById("a_doc").value.trim();
            const docFile = document.getElementById("a_doc_file").files[0];
            if (docFile) {
                const up = await uploadFile(docFile, "certificates", "achievements");
                document_url = up.file_url;
            }

            const payload = {
                title,
                issuer: document.getElementById("a_issuer").value.trim(),
                category: document.getElementById("a_cat").value,
                date_label: document.getElementById("a_date").value.trim(),
                description: document.getElementById("a_desc").value.trim(),
                credential_url: document.getElementById("a_cred").value.trim(),
                document_url,
                display_order: Number(document.getElementById("a_order").value || 0),
                is_published: document.getElementById("a_pub").checked
            };
            if (id) await api(`/admin/api/achievements/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/achievements", { method: "POST", body: payload });
            toast(id ? "Achievement updated!" : "Achievement added!", "success");
            await loadTable("achievements", renderAchievements);
        });
    }

    // =========================================================================
    // GRAPHIC DESIGN (Pictures & Videos)
    // =========================================================================
    function renderGraphicDesign() {
        const wrap = document.getElementById("graphicDesignList");
        if (!wrap) return;
        const items = state.graphic_design_items.filter(item => {
            if (state.gdFilter === "all") return true;
            if (state.gdFilter === "picture" || state.gdFilter === "video") return item.media_type === state.gdFilter;
            return item.category === state.gdFilter;
        });

        if (!items.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No graphic design items here yet. Click <strong>+ Add Picture / Video</strong> to upload one.</div></div>`;
            return;
        }

        wrap.innerHTML = items.map(item => `
            <div class="col-md-6 col-xl-3">
                <div class="admin-item-card">
                    ${item.media_type === "picture" && item.media_url
                        ? `<img src="${esc(item.media_url)}" class="admin-thumb" alt="${esc(item.title)}">`
                        : `<div class="admin-thumb-placeholder">${item.media_type === "video" ? "🎬 Video" : "No preview"}</div>`}
                    <div class="d-flex flex-wrap gap-1 mb-2">
                        <span class="admin-badge badge-cat">${esc(item.category)}</span>
                        <span class="admin-badge ${item.is_published ? "badge-published" : "badge-draft"}">${item.is_published ? "Published" : "Draft"}</span>
                        <span class="admin-tag">#${Number(item.display_order || 0)}</span>
                    </div>
                    <h6 class="serif-heading mb-2" style="font-size:1rem;">${esc(item.title || item.category)}</h6>
                    <div class="d-flex flex-wrap gap-2 mt-auto pt-2 border-top" style="border-color:var(--border-subtle)!important;">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openGraphicDesignModal('${item.id}')">Edit</button>
                        ${item.media_url ? `<a href="${esc(item.media_url)}" target="_blank" class="admin-icon-btn text-decoration-none">Open</a>` : ""}
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteGraphicDesign('${item.id}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    function openGraphicDesignModal(id = null) {
        const item = id ? state.graphic_design_items.find(x => x.id === id) || {} : {
            title: "", media_type: "picture", category: "logo", media_url: "",
            storage_bucket: "", storage_path: "", display_order: state.graphic_design_items.length + 1, is_published: true
        };

        const body = `
            <div class="row g-3">
                <div class="col-md-6">
                    <label class="form-label aurora-label">Title / Label</label>
                    <input type="text" id="gd_title" class="form-control aurora-input" value="${esc(item.title)}" placeholder="Logo 9 / Promo Reel">
                </div>
                <div class="col-md-3">
                    <label class="form-label aurora-label">Type</label>
                    <select id="gd_type" class="form-select aurora-input">
                        <option value="picture" ${item.media_type === "picture" ? "selected" : ""}>Picture</option>
                        <option value="video" ${item.media_type === "video" ? "selected" : ""}>Video</option>
                    </select>
                </div>
                <div class="col-md-3">
                    <label class="form-label aurora-label">Category</label>
                    <select id="gd_cat" class="form-select aurora-input">
                        ${["logo","emote","poster","banner","video","other"].map(c =>
                            `<option value="${c}" ${item.category === c ? "selected" : ""}>${c}</option>`
                        ).join("")}
                    </select>
                </div>
                <div class="col-12">
                    <label class="form-label aurora-label">Upload Image or Video (optional)</label>
                    <input type="file" id="gd_file" class="form-control aurora-input" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime">
                    <div class="form-text">Images upload to <code>project-gallery/</code> (max 8 MB); videos upload to <code>design-videos/</code> (max 50 MB). For larger videos, paste a Google Drive link below.</div>
                </div>
                <div class="col-12">
                    <label class="form-label aurora-label">Or Media URL (Supabase / Google Drive / Direct Link)</label>
                    <input type="text" id="gd_url" class="form-control aurora-input" value="${esc(item.media_url)}" placeholder="https://...">
                </div>
                <div class="col-md-4">
                    <label class="form-label aurora-label">Display Order</label>
                    <input type="number" id="gd_order" class="form-control aurora-input" value="${Number(item.display_order || 0)}">
                </div>
                <div class="col-md-8 d-flex align-items-end pb-2">
                    <div class="form-check form-switch">
                        <input class="form-check-input" type="checkbox" id="gd_pub" ${item.is_published ? "checked" : ""}>
                        <label class="form-check-label fw-semibold" for="gd_pub">Published</label>
                    </div>
                </div>
            </div>
        `;

        setModal(id ? "Edit Graphic Design Item" : "Add Picture / Video", body, async () => {
            const media_type = document.getElementById("gd_type").value;
            const category = document.getElementById("gd_cat").value;
            let media_url = document.getElementById("gd_url").value.trim();
            let storage_bucket = item.storage_bucket || "";
            let storage_path = item.storage_path || "";

            const file = document.getElementById("gd_file").files[0];
            if (file) {
                const targetBucket = media_type === "video" ? "design-videos" : "project-gallery";
                const folder = media_type === "video" ? "videos" : "graphic-design";
                const up = await uploadFile(file, targetBucket, folder);
                if (storage_bucket && storage_path) {
                    api("/admin/api/storage/delete", { method: "POST", body: { bucket: storage_bucket, path: storage_path } }).catch(() => {});
                }
                media_url = up.file_url;
                storage_bucket = up.storage_bucket;
                storage_path = up.storage_path;
            }

            if (!media_url) throw new Error("Please upload a file or paste a media URL.");

            const payload = {
                title: document.getElementById("gd_title").value.trim() || `${category} item`,
                media_type,
                category,
                media_url,
                storage_bucket,
                storage_path,
                display_order: Number(document.getElementById("gd_order").value || 0),
                is_published: document.getElementById("gd_pub").checked
            };

            if (id) await api(`/admin/api/graphic_design_items/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/graphic_design_items", { method: "POST", body: payload });

            toast(id ? "Graphic design item updated!" : "Graphic design item added!", "success");
            await loadTable("graphic_design_items", renderGraphicDesign);
        });
    }

    function deleteGraphicDesign(id) {
        const item = state.graphic_design_items.find(x => x.id === id);
        if (!item) return;
        confirmDelete(item.title || item.category, async () => {
            await api(`/admin/api/graphic_design_items/${id}`, { method: "DELETE" });
            if (item.storage_bucket && item.storage_path) {
                api("/admin/api/storage/delete", { method: "POST", body: { bucket: item.storage_bucket, path: item.storage_path } }).catch(() => {});
            }
            toast("Item deleted.", "success");
            await loadTable("graphic_design_items", renderGraphicDesign);
        });
    }

    // =========================================================================
    // PROFILE & SOCIAL LINKS
    // =========================================================================
    async function loadProfile() {
        const res = await api("/admin/api/profiles");
        const p = (res.items || [])[0];
        if (!p) return;
        state.profileId = p.id;
        ["full_name","brand_name","headline","subheadline","intro_primary","intro_secondary",
         "portrait_url","email","university","cv_title","cv_url","contact_heading","contact_tagline"]
            .forEach(k => {
                const el = document.getElementById(`prof_${k}`);
                if (el) el.value = p[k] || "";
            });
        if (p.portrait_url) document.getElementById("profilePortraitPreview").src = p.portrait_url;
    }

    document.getElementById("profilePortraitFile").addEventListener("change", (e) => {
        const f = e.target.files[0];
        if (f) document.getElementById("profilePortraitPreview").src = URL.createObjectURL(f);
    });

    document.getElementById("profileForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.profileId) {
            toast("No profile record found. Run seed migration 003 first.", "error");
            return;
        }
        const btn = document.getElementById("saveProfileBtn");
        btn.disabled = true;
        try {
            let portrait_url = document.getElementById("prof_portrait_url").value.trim();
            const f = document.getElementById("profilePortraitFile").files[0];
            if (f) {
                const up = await uploadFile(f, "profile");
                portrait_url = up.file_url;
                document.getElementById("prof_portrait_url").value = portrait_url;
            }
            const payload = { portrait_url };
            ["full_name","brand_name","headline","subheadline","intro_primary","intro_secondary",
             "email","university","cv_title","cv_url","contact_heading","contact_tagline"]
                .forEach(k => payload[k] = document.getElementById(`prof_${k}`).value.trim());

            await api(`/admin/api/profiles/${state.profileId}`, { method: "PATCH", body: payload });
            toast("Profile updated!", "success");
        } catch (err) {
            toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    });

    function renderSocialLinks() {
        const wrap = document.getElementById("socialLinksList");
        if (!state.social_links.length) {
            wrap.innerHTML = `<div class="col-12"><div class="admin-empty">No social links added yet.</div></div>`;
            return;
        }
        wrap.innerHTML = state.social_links.map(l => `
            <div class="col-md-6">
                <div class="admin-item-card">
                    <div class="d-flex justify-content-between mb-1">
                        <span class="fw-semibold">${esc(l.icon || "🔗")} ${esc(l.label)}</span>
                        <span class="admin-badge ${l.is_published ? "badge-published" : "badge-draft"}">${l.is_published ? "Visible" : "Hidden"}</span>
                    </div>
                    <div class="small text-truncate mb-3" style="color:var(--plum-soft);">${esc(l.url)}</div>
                    <div class="d-flex gap-2 mt-auto">
                        <button type="button" class="admin-icon-btn" onclick="AdminApp.openSocialModal('${l.id}')">Edit</button>
                        <button type="button" class="admin-icon-btn danger ms-auto" onclick="AdminApp.deleteItem('social_links','${l.id}','${esc(l.label)}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join("");
    }

    function openSocialModal(id = null) {
        const l = id ? state.social_links.find(x => x.id === id) || {} : {
            platform: "github", label: "", url: "", icon: "🔗", display_order: state.social_links.length + 1, is_published: true
        };
        const body = `
            <div class="row g-3">
                <div class="col-md-4"><label class="form-label aurora-label">Platform</label><input type="text" id="sl_platform" class="form-control aurora-input" value="${esc(l.platform)}" placeholder="github"></div>
                <div class="col-md-5"><label class="form-label aurora-label">Label *</label><input type="text" id="sl_label" class="form-control aurora-input" value="${esc(l.label)}" placeholder="GitHub"></div>
                <div class="col-md-3"><label class="form-label aurora-label">Emoji</label><input type="text" id="sl_icon" class="form-control aurora-input" value="${esc(l.icon)}"></div>
                <div class="col-12"><label class="form-label aurora-label">URL *</label><input type="text" id="sl_url" class="form-control aurora-input" value="${esc(l.url)}" placeholder="https://..."></div>
                <div class="col-md-4"><label class="form-label aurora-label">Order</label><input type="number" id="sl_order" class="form-control aurora-input" value="${Number(l.display_order || 0)}"></div>
                <div class="col-md-8 d-flex align-items-end pb-2"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="sl_pub" ${l.is_published ? "checked" : ""}><label class="form-check-label" for="sl_pub">Visible on portfolio</label></div></div>
            </div>
        `;
        setModal(id ? "Edit Social Link" : "Add Social Link", body, async () => {
            const label = document.getElementById("sl_label").value.trim();
            const url = document.getElementById("sl_url").value.trim();
            if (!label || !url) throw new Error("Label and URL are required.");
            const payload = {
                platform: document.getElementById("sl_platform").value.trim().toLowerCase() || label.toLowerCase(),
                label, url,
                icon: document.getElementById("sl_icon").value.trim() || "🔗",
                display_order: Number(document.getElementById("sl_order").value || 0),
                is_published: document.getElementById("sl_pub").checked
            };
            if (id) await api(`/admin/api/social_links/${id}`, { method: "PATCH", body: payload });
            else await api("/admin/api/social_links", { method: "POST", body: payload });
            toast(id ? "Social link updated!" : "Social link added!", "success");
            await loadTable("social_links", renderSocialLinks);
        });
    }

    function deleteItem(table, id, label) {
        confirmDelete(label, async () => {
            await api(`/admin/api/${table}/${id}`, { method: "DELETE" });
            toast("Item deleted.", "success");
            loadPanel(state.activePanel);
        });
    }

    // Boot
    loadOverview().catch(err => toast(err.message, "error"));

    return {
        quickAdd,
        openProjectModal,
        toggleProjectStatus,
        deleteGalleryImage,
        openDocumentModal,
        deleteDocument,
        openPrivateDoc,
        openSkillModal,
        openEducationModal,
        openExperienceModal,
        openAchievementModal,
        openGraphicDesignModal,
        deleteGraphicDesign,
        openSocialModal,
        deleteItem
    };
})();
